export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { LIVE_STRATEGIES, type LiveStrategy } from "@/config/live-strategies";
import { getProvider } from "@/lib/dhedge-readonly";
import { resolveChainId } from "@/lib/network-utils";
import { queryFilterSafe } from "@/lib/event-query";
import { getBenchmarkReturnPct } from "@/lib/benchmark";
import { getFromCache, setInCache } from "@/lib/cache";
import {
  calculateAlphaVsBenchmarkPct,
  calculateLifetimeNavReturnPct,
  calculateNetDepositsUsd,
  calculatePnlUsd,
  resolveStrategyStatus,
} from "@/lib/strategy-performance";
import { getTransactionTypeLabel } from "@/lib/transaction-types";

const CACHE_TTL_MS = 60_000;

const POOL_ABI = [
  "function tokenPrice() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "event Deposit(address fundAddress,address investor,address assetDeposited,uint256 amountDeposited,uint256 valueDeposited,uint256 fundTokensReceived,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
  "event Withdrawal(address fundAddress,address investor,uint256 valueWithdrawn,uint256 fundTokensWithdrawn,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
  "event TransactionExecuted(address pool,address manager,uint16 transactionType,uint256 time)",
];

type StrategySummary = {
  id: string;
  name: string;
  address: string;
  asset: string;
  timeframe: string;
  strategy: string;
  status: "active" | "unfunded" | "error";
  funded: boolean;
  sharePrice: number | null;
  tvlUsd: number | null;
  depositsUsd: number;
  withdrawalsUsd: number;
  netDepositsUsd: number;
  pnlUsd: number | null;
  lifetimeNavReturnPct: number | null;
  benchmarkReturnPct: number | null;
  alphaVsBenchmarkPct: number | null;
  transactions: {
    total: number;
    byType: Record<string, number>;
    lastTxAt: number | null;
  };
  dataQuality: {
    returnsArePlaceholder: boolean;
    benchmarkAvailable: boolean;
    historyPoints: number;
  };
  links: {
    poolPath: string;
    explorer: string;
  };
  error?: string;
};

const toTimestampMs = async (event: ethers.Event, provider: ethers.providers.Provider, fallbackSeconds?: ethers.BigNumber) => {
  if (fallbackSeconds) {
    return Number(fallbackSeconds.toString()) * 1000;
  }
  const block = await provider.getBlock(event.blockNumber);
  return (block?.timestamp || Math.floor(Date.now() / 1000)) * 1000;
};

const buildStrategySummary = async (strategy: LiveStrategy, provider: ethers.providers.Provider): Promise<StrategySummary> => {
  try {
    const poolAddress = ethers.utils.getAddress(strategy.address);
    const pool = new ethers.Contract(poolAddress, POOL_ABI, provider);

    const [depositEvents, withdrawalEvents, transactionEvents] = await Promise.all([
      queryFilterSafe(pool, pool.filters.Deposit(), provider),
      queryFilterSafe(pool, pool.filters.Withdrawal(), provider),
      queryFilterSafe(pool, pool.filters.TransactionExecuted(), provider),
    ]);

    depositEvents.sort((a, b) => a.blockNumber - b.blockNumber);
    transactionEvents.sort((a, b) => a.blockNumber - b.blockNumber);

    let tokenPrice: number | null = null;
    let totalSupply: number = 0;

    try {
      const tokenPriceRaw = await pool.tokenPrice();
      tokenPrice = Number(ethers.utils.formatEther(tokenPriceRaw));
      if (!Number.isFinite(tokenPrice) || tokenPrice < 0) {
        tokenPrice = null;
      }
    } catch {
      tokenPrice = null;
    }

    try {
      const totalSupplyRaw = await pool.totalSupply();
      totalSupply = Number(ethers.utils.formatEther(totalSupplyRaw));
    } catch {
      totalSupply = 0;
    }

    const firstDeposit = depositEvents[0];
    const firstDepositArgs = firstDeposit?.args;
    const firstDepositSharePrice =
      firstDepositArgs && firstDepositArgs.totalSupply?.gt(0)
        ? Number(ethers.utils.formatEther(firstDepositArgs.fundValue)) /
          Number(ethers.utils.formatEther(firstDepositArgs.totalSupply))
        : null;

    const lastDeposit = depositEvents[depositEvents.length - 1];
    const lastDepositArgs = lastDeposit?.args;
    const lastDepositSharePrice =
      lastDepositArgs && lastDepositArgs.totalSupply?.gt(0)
        ? Number(ethers.utils.formatEther(lastDepositArgs.fundValue)) /
          Number(ethers.utils.formatEther(lastDepositArgs.totalSupply))
        : null;

    const sharePrice = tokenPrice ?? lastDepositSharePrice;
    const tvlUsd = sharePrice !== null ? sharePrice * totalSupply : null;

    const depositsUsd = depositEvents.reduce((sum, event) => {
      const value = event.args?.valueDeposited ? Number(ethers.utils.formatEther(event.args.valueDeposited)) : 0;
      return sum + value;
    }, 0);

    const withdrawalsUsd = withdrawalEvents.reduce((sum, event) => {
      const value = event.args?.valueWithdrawn ? Number(ethers.utils.formatEther(event.args.valueWithdrawn)) : 0;
      return sum + value;
    }, 0);

    const netDepositsUsd = calculateNetDepositsUsd(depositsUsd, withdrawalsUsd);
    const pnlUsd = tvlUsd !== null ? calculatePnlUsd(tvlUsd, netDepositsUsd) : null;

    const lifetimeNavReturnPct = calculateLifetimeNavReturnPct(firstDepositSharePrice, sharePrice);

    let benchmarkReturnPct: number | null = null;
    let benchmarkAvailable = false;

    if (firstDeposit) {
      const inceptionMs = await toTimestampMs(firstDeposit, provider, firstDeposit.args?.time);
      const benchmark = await getBenchmarkReturnPct(strategy.coingeckoAssetId, inceptionMs, Date.now());
      benchmarkReturnPct = benchmark.returnPct;
      benchmarkAvailable = benchmark.available;
    }

    const alphaVsBenchmarkPct = calculateAlphaVsBenchmarkPct(lifetimeNavReturnPct, benchmarkReturnPct);

    const byType: Record<string, number> = {};
    let lastTxAt: number | null = null;

    for (const event of transactionEvents) {
      const txType = Number(event.args?.transactionType ?? 0);
      const label = getTransactionTypeLabel(txType);
      byType[label] = (byType[label] || 0) + 1;
      const txAt = await toTimestampMs(event, provider, event.args?.time);
      if (!lastTxAt || txAt > lastTxAt) {
        lastTxAt = txAt;
      }
    }

    const status = resolveStrategyStatus({
      totalSupply,
      depositsCount: depositEvents.length,
    });

    return {
      id: strategy.id,
      name: strategy.name,
      address: poolAddress,
      asset: strategy.asset,
      timeframe: strategy.timeframe,
      strategy: strategy.strategy,
      status,
      funded: status === "active",
      sharePrice,
      tvlUsd,
      depositsUsd,
      withdrawalsUsd,
      netDepositsUsd,
      pnlUsd,
      lifetimeNavReturnPct,
      benchmarkReturnPct,
      alphaVsBenchmarkPct,
      transactions: {
        total: transactionEvents.length,
        byType,
        lastTxAt,
      },
      dataQuality: {
        returnsArePlaceholder: depositEvents.length < 2,
        benchmarkAvailable,
        historyPoints: depositEvents.length,
      },
      links: {
        poolPath: `/pool/${poolAddress}?network=${strategy.network}`,
        explorer: `https://arbiscan.io/address/${poolAddress}`,
      },
    };
  } catch (error: any) {
    return {
      id: strategy.id,
      name: strategy.name,
      address: strategy.address,
      asset: strategy.asset,
      timeframe: strategy.timeframe,
      strategy: strategy.strategy,
      status: "error",
      funded: false,
      sharePrice: null,
      tvlUsd: null,
      depositsUsd: 0,
      withdrawalsUsd: 0,
      netDepositsUsd: 0,
      pnlUsd: null,
      lifetimeNavReturnPct: null,
      benchmarkReturnPct: null,
      alphaVsBenchmarkPct: null,
      transactions: {
        total: 0,
        byType: {},
        lastTxAt: null,
      },
      dataQuality: {
        returnsArePlaceholder: true,
        benchmarkAvailable: false,
        historyPoints: 0,
      },
      links: {
        poolPath: `/pool/${strategy.address}?network=${strategy.network}`,
        explorer: `https://arbiscan.io/address/${strategy.address}`,
      },
      error: error?.message || "Failed to calculate strategy performance",
    };
  }
};

export async function GET(request: NextRequest) {
  const networkParam = request.nextUrl.searchParams.get("network");
  const chainId = resolveChainId(networkParam);
  if (chainId !== 42161) {
    return NextResponse.json(
      {
        status: "fail",
        msg: "This endpoint currently supports Arbitrum only (42161)",
      },
      { status: 400 },
    );
  }

  const cacheKey = `strategies-performance:${chainId}`;
  const cached = getFromCache<any>(cacheKey);
  if (cached) {
    return NextResponse.json(cached);
  }

  const provider = getProvider(chainId);
  const strategies = await Promise.all(LIVE_STRATEGIES.map((strategy) => buildStrategySummary(strategy, provider)));

  const payload = {
    status: "success",
    generatedAt: Date.now(),
    network: chainId,
    source: {
      onchain: true,
      benchmark: "coingecko",
    },
    strategies,
  };

  setInCache(cacheKey, payload, CACHE_TTL_MS);

  return NextResponse.json(payload);
}
