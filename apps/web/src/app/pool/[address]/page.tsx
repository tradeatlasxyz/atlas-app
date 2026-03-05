"use client";
import { useParams, useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getAssetMeta } from "@/lib/prices";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Nav } from "@/components/nav";
import { RiskScoreBadge } from "@/components/RiskScoreBadge";
import { PoolTabs, PoolTab } from "@/components/PoolTabs";
import { DepositorsTable } from "@/components/DepositorsTable";
import { ActivityTable } from "@/components/ActivityTable";
import { BuySellPanel } from "@/components/BuySellPanel";
import { LiveBadge } from "@/components/LiveBadge";
import { LivePerformanceChart } from "@/components/LivePerformanceChart";
import { TradingSetupBanner } from "@/components/TradingSetupBanner";
import { TradeHistoryTable } from "@/components/TradeHistoryTable";
import { LivePerformancePanel } from "@/components/LivePerformancePanel";
import { OpenPositionsPanel } from "@/components/OpenPositionsPanel";
import { SignalFeedPanel } from "@/components/SignalFeedPanel";
import { VaultHealthPanel } from "@/components/VaultHealthPanel";
import { InvestorReportCard } from "@/components/InvestorReportCard";
import {
  fetchPoolMetrics,
  fetchPoolHistory,
  fetchPoolDepositors,
  fetchPoolDeposits,
  fetchPoolWithdrawals,
  fetchPoolActivity,
  fetchPoolTrades,
  fetchLivePerformance,
  fetchVaultPositions,
  fetchSignalLog,
  fetchVaultHealth,
  fetchInvestorReport,
} from "@/lib/metrics";
import { resolveChainId, resolveNetworkConfig } from "@/lib/network-utils";
import { chainName } from "@/lib/chains";
import { useWriteContract, useReadContract, useReadContracts, useSignMessage, useSwitchChain, usePublicClient } from "wagmi";
import { poolLogicAbi, poolManagerLogicAbi, poolFactoryAbi, erc20Abi, referralRegistryAbi } from "@/lib/abi";
import { useToast } from "@/components/toast";
import { useComplianceStatus } from "@/hooks/useComplianceStatus";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";
import { decodeReferralCode, ZERO_BYTES32 } from "@/lib/referral";

/* ─── Mosaic Pattern (deterministic from address) ─── */
function MosaicPattern({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    }
    const next = () => {
      hash = (hash * 1103515245 + 12345) | 0;
      return Math.abs(hash) / 2147483647;
    };
    const cols = 24;
    const rows = 8;
    const result: { x: number; y: number; opacity: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        result.push({ x: c, y: r, opacity: 0.15 + next() * 0.6 });
      }
    }
    return result;
  }, [seed]);

  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 24 8" preserveAspectRatio="none">
      {cells.map((cell, i) => (
        <rect
          key={i}
          x={cell.x}
          y={cell.y}
          width={1}
          height={1}
          fill="rgb(198, 185, 255)"
          opacity={cell.opacity}
        />
      ))}
    </svg>
  );
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

const shortenAddress = (value?: string) => {
  if (!value) return "—";
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
};

export default function PoolPage() {
  const params = useParams<{ address: string }>();
  const searchParams = useSearchParams();
  const poolAddress = params.address as string;
  const networkParam = searchParams.get("network");
  const chainId = resolveChainId(networkParam);
  const networkConfig = resolveNetworkConfig(networkParam);
  const networkKey = chainId.toString();
  const { Toast, push } = useToast();
  const { openWalletModal } = useWalletConnectAction();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const publicClient = usePublicClient({ chainId });
  const { address, chain: walletChain, isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const { switchChainAsync } = useSwitchChain();
  const { data: managerLogic } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: poolLogicAbi,
    functionName: "poolManagerLogic",
    chainId,
  });
  const gmxMarkets = useMemo((): Array<{ symbol: string; address: string; description?: string }> => {
    if (!networkConfig || chainId !== 42161) return [];
    return networkConfig.gmxMarkets || [];
  }, [chainId, networkConfig]);
  const gmxReadContracts = useMemo(() => {
    if (!managerLogic || gmxMarkets.length === 0) return [];
    return gmxMarkets.map((market) => ({
      address: managerLogic as `0x${string}`,
      abi: poolManagerLogicAbi,
      functionName: "isSupportedAsset",
      args: [market.address],
      chainId,
    }));
  }, [managerLogic, gmxMarkets, chainId]);
  const { data: gmxSupportedData, isLoading: gmxSupportedLoading } = useReadContracts({
    contracts: gmxReadContracts,
    query: { enabled: gmxReadContracts.length > 0 },
  });
  const gmxSupportedMap = useMemo(() => {
    const map = new Map<string, boolean>();
    gmxMarkets.forEach((market, idx) => {
      const supported = gmxSupportedData?.[idx]?.result as boolean | undefined;
      map.set(market.address.toLowerCase(), Boolean(supported));
    });
    return map;
  }, [gmxMarkets, gmxSupportedData]);

  const { data: onchainManager } = useReadContract({
    address: managerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "manager",
    chainId,
    query: { enabled: !!managerLogic },
  });

  const isManager =
    !!address &&
    !!onchainManager &&
    address.toLowerCase() === (onchainManager as string).toLowerCase();

  const [selectedGmxMarkets, setSelectedGmxMarkets] = useState<string[]>([]);
  const [isGmxSubmitting, setIsGmxSubmitting] = useState(false);

  const { data: currentSupportedAssets } = useReadContract({
    address: managerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "getSupportedAssets",
    chainId,
    query: { enabled: !!managerLogic },
  });

  const { data: contractName } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: [{ name: "name", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }],
    functionName: "name",
    chainId,
  });

  const { data: contractSymbol } = useReadContract({
    address: poolAddress as `0x${string}`,
    abi: [{ name: "symbol", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }],
    functionName: "symbol",
    chainId,
  });

  const [activeTab, setActiveTab] = useState<PoolTab>("all");
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const [feeDraft, setFeeDraft] = useState({ perf: "", mgmt: "", entry: "", exit: "" });

  const [traderAddressInput, setTraderAddressInput] = useState("");
  const [isSettingTrader, setIsSettingTrader] = useState(false);
  const [isFundingWeth, setIsFundingWeth] = useState(false);
  const [wethFundAmount, setWethFundAmount] = useState("0.01");
  const [healthSignature, setHealthSignature] = useState<string | null>(null);
  const [isSigningHealth, setIsSigningHealth] = useState(false);
  const { data: complianceStatus } = useComplianceStatus();
  const isGeoBlocked = complianceStatus?.isRestricted ?? false;
  const geoBlockedReason = isGeoBlocked
    ? `Vault interactions are unavailable in your jurisdiction${complianceStatus?.countryCode ? ` (${complianceStatus.countryCode})` : ""}.`
    : undefined;

  const { data: onchainTrader, refetch: refetchTrader } = useReadContract({
    address: managerLogic as `0x${string}`,
    abi: poolManagerLogicAbi,
    functionName: "trader",
    chainId,
    query: { enabled: !!managerLogic },
  });

  const { data: traderReferralInfo, isLoading: traderReferralLoading } = useReadContract({
    address: networkConfig.referralRegistryAddress as `0x${string}`,
    abi: referralRegistryAbi,
    functionName: "getTraderReferralInfo",
    args: address ? [poolAddress as `0x${string}`, address as `0x${string}`] : undefined,
    chainId,
    query: {
      enabled: !!networkConfig.referralRegistryAddress && !!address,
    },
  });

  const referralCode = (Array.isArray(traderReferralInfo)
    ? traderReferralInfo[0]
    : (traderReferralInfo as { code?: `0x${string}` } | undefined)?.code) as `0x${string}` | undefined;
  const referralReferrer = (Array.isArray(traderReferralInfo)
    ? traderReferralInfo[1]
    : (traderReferralInfo as { referrer?: `0x${string}` } | undefined)?.referrer) as `0x${string}` | undefined;
  const hasReferralAttribution = !!referralReferrer && referralReferrer.toLowerCase() !== ZERO_ADDRESS;
  const readableReferralCode = decodeReferralCode(referralCode);
  const formattedReferralCode = referralCode && referralCode.toLowerCase() !== ZERO_BYTES32
    ? readableReferralCode ?? `${referralCode.slice(0, 10)}…${referralCode.slice(-6)}`
    : null;

  const BACKEND_TRADER_ADDRESS = process.env.NEXT_PUBLIC_BACKEND_TRADER_ADDRESS || "";
  const isAtlasTraderSet = onchainTrader &&
    BACKEND_TRADER_ADDRESS &&
    (onchainTrader as string).toLowerCase() === BACKEND_TRADER_ADDRESS.toLowerCase();
  const hasNoTrader = !onchainTrader || onchainTrader === "0x0000000000000000000000000000000000000000";

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["poolMetrics", poolAddress, networkKey],
    queryFn: () => fetchPoolMetrics(poolAddress, networkKey),
  });
  const isManagerOrTrader = useMemo(() => {
    if (!address || !metrics) return false;
    const target = address.toLowerCase();
    return [metrics.manager, metrics.trader].some((addr) => addr && addr.toLowerCase() === target);
  }, [address, metrics]);

  const hasMetrics = Boolean(metrics);

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ["poolHistory", poolAddress, networkKey],
    queryFn: () => fetchPoolHistory(poolAddress, networkKey),
  });
  const performanceData = useMemo(() => {
    if (!history || history.length === 0) return [];
    return history
      .filter((point) => Number.isFinite(point.sharePrice) && point.sharePrice > 0)
      .map((point) => ({
        date: new Date(point.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
        value: point.sharePrice,
        timestamp: point.timestamp,
      }));
  }, [history]);
  const launchDate = useMemo(() => {
    if (!history || history.length === 0) return "TBD";
    return new Date(history[0].timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }, [history]);
  const lastUpdated = useMemo(() => {
    if (!history || history.length === 0) return null;
    const last = history[history.length - 1];
    const date = new Date(last.timestamp);
    return isNaN(date.getTime()) ? null : date;
  }, [history]);

  const { data: depositorsData, isLoading: depositorsLoading } = useQuery({
    queryKey: ["poolDepositors", poolAddress, networkKey],
    queryFn: () => fetchPoolDepositors(poolAddress, networkKey),
    enabled: activeTab === "depositors" || activeTab === "all",
  });

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ["poolActivity", poolAddress, networkKey],
    queryFn: () => fetchPoolActivity(poolAddress, undefined, networkKey),
    enabled: activeTab === "activity",
  });

  const { data: depositsData, isLoading: depositsLoading } = useQuery({
    queryKey: ["poolDepositsHistory", poolAddress, networkKey],
    queryFn: () => fetchPoolDeposits(poolAddress, undefined, networkKey),
    enabled: activeTab === "activity",
  });

  const { data: withdrawalsData, isLoading: withdrawalsLoading } = useQuery({
    queryKey: ["poolWithdrawalsHistory", poolAddress, networkKey],
    queryFn: () => fetchPoolWithdrawals(poolAddress, undefined, networkKey),
    enabled: activeTab === "activity",
  });

  const { data: tradeHistoryData } = useQuery({
    queryKey: ["poolTradeHistory", poolAddress, networkKey],
    queryFn: () => fetchPoolTrades(poolAddress, networkKey),
  });

  const { data: livePerformanceData } = useQuery({
    queryKey: ["poolLivePerformance", poolAddress, networkKey],
    queryFn: () => fetchLivePerformance(poolAddress, networkKey),
  });

  const { data: positionsData } = useQuery({
    queryKey: ["poolPositions", poolAddress, networkKey],
    queryFn: () => fetchVaultPositions(poolAddress, networkKey),
  });

  const signalLogQuery = useInfiniteQuery({
    queryKey: ["poolSignals", poolAddress, networkKey],
    queryFn: ({ pageParam = 1 }) =>
      fetchSignalLog(poolAddress, pageParam, 20, networkKey),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage?.meta?.hasMore ? (lastPage.meta.page ?? 1) + 1 : undefined,
    enabled: isConnectedStrict && isManagerOrTrader,
  });

  const { data: healthData } = useQuery({
    queryKey: ["poolHealth", poolAddress, networkKey],
    queryFn: () =>
      fetchVaultHealth(
        poolAddress,
        networkKey,
        address,
        healthSignature ?? undefined
      ),
    enabled: isConnectedStrict && isManagerOrTrader && Boolean(address) && Boolean(healthSignature),
  });

  const handleAuthorizeHealth = async () => {
    if (!address) return;
    try {
      setIsSigningHealth(true);
      const signature = await signMessageAsync({
        message: `atlas-health:${poolAddress.toLowerCase()}`,
      });
      setHealthSignature(signature);
    } catch (error) {
      console.error("Health authorization signature failed:", error);
      push("Health authorization signature failed", "error");
    } finally {
      setIsSigningHealth(false);
    }
  };

  const { data: investorReportData, isLoading: investorReportLoading } = useQuery({
    queryKey: ["poolInvestorReport", poolAddress],
    queryFn: () => fetchInvestorReport(poolAddress),
  });

  useEffect(() => {
    if (!poolAddress) return;
    const key = `risk-ack:${poolAddress.toLowerCase()}`;
    const stored = window.localStorage.getItem(key);
    setRiskAcknowledged(stored === "true");
  }, [poolAddress]);

  const toggleGmxMarket = (address: string) => {
    setSelectedGmxMarkets((prev) =>
      prev.includes(address) ? prev.filter((a) => a !== address) : [...prev, address]
    );
  };

  const handleEnableGmxMarkets = async () => {
    if (!managerLogic) { push("Manager logic contract not found.", "error"); return; }
    const assetsToAdd = selectedGmxMarkets.filter(
      (addr) => !gmxSupportedMap.get(addr.toLowerCase())
    );
    if (assetsToAdd.length === 0) { push("No new GMX markets selected.", "info"); return; }
    try {
      setIsGmxSubmitting(true);

      // Pre-validate each asset against the factory's governance.
      // The Atlas factory may not have all assets registered.
      const validAssets: string[] = [];
      const invalidAssets: string[] = [];
      for (const addr of assetsToAdd) {
        try {
          const isValid = await publicClient!.readContract({
            address: networkConfig.factoryAddress as `0x${string}`,
            abi: poolFactoryAbi,
            functionName: "isValidAsset",
            args: [addr as `0x${string}`],
          });
          if (isValid) {
            validAssets.push(addr);
          } else {
            const meta = gmxMarkets.find((m) => m.address === addr);
            invalidAssets.push(meta?.symbol || addr.slice(0, 10));
          }
        } catch {
          validAssets.push(addr); // If validation call fails, try adding anyway
        }
      }

      if (invalidAssets.length > 0) {
        push(`Skipping unregistered assets: ${invalidAssets.join(", ")}. Contact protocol team to register.`, "info");
      }

      if (validAssets.length === 0) {
        push("None of the selected assets are registered on the protocol yet.", "error");
        return;
      }

      const addAssets = validAssets.map((asset) => ({ asset: asset as `0x${string}`, isDeposit: false }));
      await writeContractAsync({
        address: managerLogic as `0x${string}`,
        abi: poolManagerLogicAbi,
        functionName: "changeAssets",
        args: [addAssets, []],
        chainId,
      });
      push("Transaction submitted. GMX markets will be enabled once confirmed.", "success");
      setSelectedGmxMarkets([]);
    } catch (err) {
      console.error("Failed to add GMX markets:", err);
      push("Failed to add GMX markets. Please try again.", "error");
    } finally {
      setIsGmxSubmitting(false);
    }
  };

  const handleSetTrader = async (traderAddress: string) => {
    if (!managerLogic || !traderAddress) { push("Invalid trader address.", "error"); return; }
    if (!/^0x[a-fA-F0-9]{40}$/.test(traderAddress)) { push("Invalid Ethereum address format.", "error"); return; }
    try {
      setIsSettingTrader(true);
      if (walletChain?.id !== chainId) {
        push(`Switching to ${networkConfig?.name || 'required network'}...`, "info");
        try { await switchChainAsync({ chainId }); } catch (switchErr) {
          console.error("Failed to switch chain:", switchErr);
          push(`Please switch your wallet to ${networkConfig?.name || 'Arbitrum'} manually.`, "error");
          setIsSettingTrader(false);
          return;
        }
      }
      await writeContractAsync({
        address: managerLogic as `0x${string}`,
        abi: poolManagerLogicAbi,
        functionName: "setTrader",
        args: [traderAddress as `0x${string}`],
        chainId,
      });
      push("Transaction submitted! Waiting for confirmation...", "info");
      setTraderAddressInput("");
      const refetchWithRetry = async () => {
        for (let i = 0; i < 10; i++) {
          await new Promise(resolve => setTimeout(resolve, 2000));
          await refetchTrader();
        }
      };
      refetchWithRetry();
      push("Trader set successfully!", "success");
    } catch (err) {
      console.error("Failed to set trader:", err);
      push("Failed to set trader. Make sure you are the vault manager.", "error");
    } finally {
      setIsSettingTrader(false);
    }
  };

  const WETH_ADDRESS = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
  const handleFundWeth = async () => {
    const parsedAmount = parseFloat(wethFundAmount);
    if (!parsedAmount || parsedAmount <= 0) { push("Enter a valid WETH amount.", "error"); return; }
    try {
      setIsFundingWeth(true);
      if (walletChain?.id !== chainId) { await switchChainAsync({ chainId }); }
      const amount = BigInt(Math.round(parsedAmount * 1e18));
      await writeContractAsync({
        address: WETH_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: "transfer",
        args: [poolAddress as `0x${string}`, amount],
        chainId,
      });
      push("WETH transfer submitted! No shares minted — this funds execution fees.", "success");
    } catch (err) {
      console.error("Failed to fund WETH:", err);
      push("Failed to transfer WETH. Check your WETH balance.", "error");
    } finally {
      setIsFundingWeth(false);
    }
  };

  const poolName = (contractName as string) || (poolAddress.slice(0, 6) + "…" + poolAddress.slice(-4));
  const poolSymbol = (contractSymbol as string) || "POOL";
  const aiScore = metrics?.aiScore;
  const supportedAssets = networkConfig.assets?.filter((a: any) => a.isDeposit) || [];
  const sharePrice = metrics?.sharePrice && metrics.sharePrice > 0 ? metrics.sharePrice : 1;

  const tabCounts = {
    depositors: depositorsData?.totalDepositors,
    activity: activityData?.totalRecords || (depositsData?.totalDeposits || 0) + (withdrawalsData?.totalWithdrawals || 0),
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case "all":
      case "depositors":
        return (
          <DepositorsTable
            depositors={depositorsData?.depositors || []}
            isLoading={depositorsLoading}
            poolSymbol={poolSymbol}
            blockExplorer={networkConfig.blockExplorer}
          />
        );
      case "activity":
        return (
          <ActivityTable
            activities={activityData?.activities || []}
            deposits={depositsData?.deposits}
            withdrawals={withdrawalsData?.withdrawals}
            isLoading={activityLoading || depositsLoading || withdrawalsLoading}
            chainId={chainId}
            blockExplorer={networkConfig.blockExplorer}
            poolSymbol={poolSymbol}
          />
        );
      case "stats":
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-muted">Vault Information</h4>
                <div className="bg-surface rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Vault Address</span>
                    <Link href={`${networkConfig.blockExplorer}/address/${poolAddress}`} target="_blank" rel="noreferrer" className="text-accent2 hover:underline font-mono">
                      {poolAddress.slice(0, 10)}…{poolAddress.slice(-8)}
                    </Link>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Token Price</span>
                    <span className="font-semibold">${sharePrice.toFixed(4)}</span>
                  </div>
                  {metrics && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted">TVL</span>
                        <span className="font-semibold">${metrics.tvl.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted">Performance Fee</span>
                        <span>{(metrics.performanceFee / 100).toFixed(2)}%</span>
                      </div>
                      {metrics.managementFee !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-muted">Management Fee</span>
                          <span>{(metrics.managementFee / 100).toFixed(2)}%</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-muted">Exit Cooldown</span>
                        <span>{Math.floor(metrics.exitCooldown / (24 * 60 * 60))} days</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                <h4 className="font-semibold text-muted">Manager Information</h4>
                <div className="bg-surface rounded-lg p-4 space-y-2 text-sm">
                  {metrics && (
                    <>
                      <div className="flex justify-between items-start">
                        <span className="text-muted">Manager</span>
                        <Link href={`${networkConfig.blockExplorer}/address/${metrics.manager}`} target="_blank" rel="noreferrer" className="text-accent2 hover:underline font-mono text-right">
                          {metrics.manager === "0x0000000000000000000000000000000000000000" ? "Not set" : `${metrics.manager.slice(0, 10)}…`}
                        </Link>
                      </div>
                      <div className="flex justify-between items-start">
                        <span className="text-muted">Trader</span>
                        <Link href={`${networkConfig.blockExplorer}/address/${metrics.trader}`} target="_blank" rel="noreferrer" className="text-accent2 hover:underline font-mono text-right">
                          {metrics.trader === "0x0000000000000000000000000000000000000000" ? "Not set" : `${metrics.trader.slice(0, 10)}…`}
                        </Link>
                      </div>
                      {managerLogic && (
                        <div className="flex justify-between items-start">
                          <span className="text-muted">Manager Logic</span>
                          <Link href={`${networkConfig.blockExplorer}/address/${managerLogic}`} target="_blank" rel="noreferrer" className="text-accent2 hover:underline font-mono text-right">
                            {String(managerLogic).slice(0, 10)}…
                          </Link>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-muted">Performance Metrics</h4>
              <div className="bg-surface rounded-lg p-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  {metrics && (
                    <>
                      <div>
                        <div className="text-muted mb-1">24h Return</div>
                        <div className={`font-semibold ${returnColor(metrics.returns24h)}`}>
                          {fmtReturn(metrics.returns24h)}
                        </div>
                        {metrics.returns24h === 0 && <div className="text-[11px] text-muted mt-0.5">Insufficient data</div>}
                      </div>
                      <div>
                        <div className="text-muted mb-1">1W Return</div>
                        <div className={`font-semibold ${returnColor(metrics.returns1w)}`}>
                          {fmtReturn(metrics.returns1w)}
                        </div>
                        {metrics.returns1w === 0 && <div className="text-[11px] text-muted mt-0.5">Insufficient data</div>}
                      </div>
                      <div>
                        <div className="text-muted mb-1">1M Return</div>
                        <div className={`font-semibold ${returnColor(metrics.returns1m)}`}>
                          {fmtReturn(metrics.returns1m)}
                        </div>
                        {metrics.returns1m === 0 && <div className="text-[11px] text-muted mt-0.5">Insufficient data</div>}
                      </div>
                      <div>
                        <div className="text-muted mb-1">Risk Score</div>
                        <RiskScoreBadge score={metrics.riskScore} />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-semibold text-muted">Risk Analysis</h4>
              <div className="bg-surface rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-muted mb-1">Sortino Ratio</div>
                    <div className={`font-semibold ${metrics?.sortinoRatio !== undefined && metrics.sortinoRatio !== 0
                      ? metrics.sortinoRatio > 0 ? "text-green-400" : "text-red-400"
                      : "text-muted"
                      }`}>
                      {metrics?.sortinoRatio !== undefined && metrics.sortinoRatio !== 0
                        ? metrics.sortinoRatio.toFixed(2)
                        : metrics?.historicalDataPoints === 0 ? "No data" : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted mb-1">Downside Volatility</div>
                    <div className="font-semibold">
                      {metrics?.downsideVolatility !== undefined && metrics.downsideVolatility !== 0
                        ? `${metrics.downsideVolatility.toFixed(2)}%`
                        : metrics?.historicalDataPoints === 0 ? "No data" : "—"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  /* ─── Helper: format returns (treat 0 as "no data yet" to avoid misleading display) ─── */
  const fmtReturn = (v?: number | null) => {
    if (v === undefined || v === null || !Number.isFinite(v)) return "—";
    if (v === 0) return "—";
    const sign = v >= 0 ? "+" : "";
    return `${sign}${v.toFixed(2)}%`;
  };
  const returnColor = (v?: number | null) => {
    if (v === undefined || v === null || !Number.isFinite(v) || v === 0) return "text-foreground/40";
    if (v > 0) return "text-green-600 dark:text-green-400";
    if (v < 0) return "text-red-600 dark:text-red-400";
    return "text-foreground";
  };

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>
      {Toast}

      {/* Live status bar */}
      <div className="max-w-7xl mx-auto px-4 mb-4">
        <div className="flex items-center justify-between text-xs text-foreground/50">
          <div className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
            <span className="font-medium">Atlas Vault</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span>Live Trading</span>
          </div>
        </div>
      </div>

      {/* ━━━ 1. VAULT BANNER HEADER ━━━ */}
      <div className="relative w-full overflow-hidden rounded-xl mx-auto max-w-7xl mt-2 border border-border" style={{ minHeight: 200 }}>
        {/* Banner background image — same as explore cards */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: "url('/brand/atlas/landing/vault-banner.png')",
            backgroundSize: "cover",
            backgroundPosition: "center",
            imageRendering: "pixelated",
          }}
        />

        {/* Subtle gradient for text legibility at the bottom */}
        <div className="absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-transparent" />

        <div className="relative px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-between h-full" style={{ minHeight: 200 }}>
          {/* CTA — top right */}
          <div className="flex justify-start sm:justify-end">
            {!isConnectedStrict ? (
              <button
                className="touch-target w-full sm:w-auto min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-lg font-semibold text-sm hover:opacity-90 transition-colors shadow-lg"
                style={{ background: "#1c1c1c", color: "#fff" }}
                onClick={() => {
                  void openWalletModal();
                }}
              >
                {isConnectionPending ? "Connecting Wallet..." : "Connect Wallet To Invest"}
              </button>
            ) : (
              <div className="px-4 py-2 rounded-lg text-sm" style={{ background: "rgba(0,0,0,0.1)", color: "#1c1c1c" }}>
                {address?.slice(0, 6)}…{address?.slice(-4)}
              </div>
            )}
          </div>

          {/* Vault name + Live badge + network — bottom left (always black text) */}
          <div className="mt-auto">
            <h1 className="text-3xl md:text-4xl font-display font-bold tracking-tight drop-shadow-sm" style={{ color: "#1c1c1c" }}>
              {poolName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <LiveBadge size="sm" />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "#1c1c1c", color: "#fff" }}>
                {chainName(chainId)}
              </span>
              {poolSymbol !== "POOL" && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "rgba(28,28,28,0.8)", color: "#fff" }}>
                  ${poolSymbol}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ━━━ MAIN CONTENT ━━━ */}
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

        {/* Trading Setup Banner — managers only */}
        {managerLogic && (
          <TradingSetupBanner
            vaultAddress={poolAddress}
            poolManagerLogicAddress={managerLogic as string}
            factoryAddress={networkConfig.factoryAddress}
            traderAddress={onchainTrader as string | null}
            isManager={isManager}
            chainId={chainId}
            onSetupComplete={() => refetchTrader()}
          />
        )}

        {/* ━━━ 2. METRICS STRIP ━━━ */}
        <div className="border border-border rounded-xl bg-transparent px-4 sm:px-6 py-5 space-y-4">
          {/* Row 1: Return metrics */}
          {metricsLoading ? (
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map(i => (
                <div key={i} className="rounded-lg bg-surface/70 px-3 py-3 animate-pulse">
                  <div className="h-7 w-20 bg-foreground/10 rounded mb-1" />
                  <div className="h-3 w-14 bg-foreground/5 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-3 gap-3">
              {[
                { label: "24h Return", value: metrics?.returns24h },
                { label: "7d Return", value: metrics?.returns1w },
                { label: "30d Return", value: metrics?.returns1m },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg bg-surface/70 px-3 py-3">
                  <div className={`text-xl sm:text-2xl font-display font-semibold tracking-tight tabular-nums ${returnColor(value)}`}>
                    {fmtReturn(value)}
                  </div>
                  <div className="text-[11px] text-foreground/50 mt-0.5">
                    {label}
                    {value === 0 ? " • Insufficient data" : ""}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Row 2: TVL, Share Price, AI Score, Risk */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg bg-surface/70 px-3 py-2.5">
              <div className="text-lg font-display font-semibold tracking-tight tabular-nums">
                {hasMetrics ? `$${metrics!.tvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "—"}
              </div>
              <div className="text-[11px] text-foreground/50">TVL</div>
            </div>
            <div className="rounded-lg bg-surface/70 px-3 py-2.5">
              <div className="text-lg font-display font-semibold tracking-tight tabular-nums">
                ${sharePrice.toFixed(4)}
              </div>
              <div className="text-[11px] text-foreground/50">Share Price</div>
            </div>
            <div className="border border-border rounded-lg px-3 py-2.5 text-center">
              <div className="text-lg font-display font-semibold">
                {aiScore !== undefined ? aiScore : "—"}
              </div>
              <div className="text-[11px] text-foreground/50">AI Score</div>
            </div>
            <div className="bg-foreground text-background rounded-lg px-3 py-2.5 text-center">
              <div className="text-lg font-display font-semibold">
                {hasMetrics ? (metrics!.riskScore ? `${metrics!.riskScore}/7` : "6/7") : "—"}
              </div>
              <div className="text-[11px] text-background/60">Risk Score</div>
            </div>
          </div>

          {/* Row 3: On-chain trust indicators */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-foreground/50 pt-1 border-t border-border/50">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Live on-chain data
            </span>
            <span className="font-mono">
              {poolAddress.slice(0, 6)}…{poolAddress.slice(-4)}
            </span>
            <Link
              href={`${networkConfig.blockExplorer}/address/${poolAddress}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors underline underline-offset-2"
            >
              View on {chainId === 42161 ? "Arbiscan" : chainId === 8453 ? "Basescan" : "Explorer"}
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
            </Link>
            {metrics?.historicalDataPoints !== undefined && (
              <span>{metrics.historicalDataPoints} data points</span>
            )}
          </div>
        </div>

        {/* ━━━ 3. CHART + BUY/SELL — side by side ━━━ */}
        <div className="flex flex-col md:flex-row gap-6 md:items-stretch">
          {/* Live Performance Chart — equal width */}
          <div className="md:w-1/2 min-w-0 flex flex-col">
            <div className="flex-1">
              <LivePerformanceChart data={performanceData} launchDate={launchDate} />
            </div>
          </div>

          {/* Buy / Sell Panel — equal width */}
          <div className="md:w-1/2 space-y-4">
            <BuySellPanel
              poolAddress={poolAddress}
              poolSymbol={poolSymbol}
              sharePrice={sharePrice}
              supportedAssets={supportedAssets}
              networkConfig={networkConfig}
              chainId={chainId}
              requireRiskAcknowledgement
              geoBlocked={isGeoBlocked}
              geoBlockedReason={geoBlockedReason}
              riskAcknowledged={riskAcknowledged}
              onRiskAcknowledgedChange={(accepted) => {
                const key = `risk-ack:${poolAddress.toLowerCase()}`;
                setRiskAcknowledged(accepted);
                window.localStorage.setItem(key, accepted ? "true" : "false");
              }}
            />
            <div className="rounded-2xl border border-accent/20 bg-accent/5 p-4 space-y-2">
              <div className="text-xs uppercase tracking-[0.08em] text-accent2 font-medium">Referral Attribution</div>
              {!networkConfig.referralRegistryAddress ? (
                <p className="text-sm text-muted">
                  Referral registry is not configured on this network yet.
                </p>
              ) : !address ? (
                <p className="text-sm text-muted">
                  Connect your wallet to view your referral attribution for this vault.
                </p>
              ) : traderReferralLoading ? (
                <p className="text-sm text-muted">Loading referral attribution…</p>
              ) : hasReferralAttribution ? (
                <div className="space-y-1.5 text-sm">
                  <div>
                    Referred by{" "}
                    <Link
                      href={`${networkConfig.blockExplorer}/address/${referralReferrer as string}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent2 hover:text-accent font-mono transition-colors"
                    >
                      {shortenAddress(referralReferrer as string)}
                    </Link>
                  </div>
                  {formattedReferralCode && (
                    <div className="text-muted">
                      Code: <span className="font-mono text-accent2">{formattedReferralCode}</span>
                    </div>
                  )}
                  <p className="text-xs text-muted mt-1.5">
                    Your vault returns are not affected by this referral. Referral rewards are paid from protocol fees.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted">
                  No referral is bound to your wallet for this vault yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ━━━ 4. RISK & VERIFICATION SECTION ━━━ */}
        <div className="rounded-xl border border-border px-4 sm:px-6 py-5 space-y-4">
          {/* Verification row */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Verified on-chain
            </span>
            <Link
              href={`${networkConfig.blockExplorer}/address/${poolAddress}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-foreground/50 hover:text-foreground transition-colors"
            >
              <span className="font-mono">{poolAddress.slice(0, 6)}…{poolAddress.slice(-4)}</span>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
            </Link>
            <span className="text-foreground/40">·</span>
            <span className="text-foreground/50">{chainName(chainId)} Network</span>
            {lastUpdated && (
              <>
                <span className="text-foreground/40">·</span>
                <span className="text-foreground/50 tabular-nums">
                  Last update: {lastUpdated.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                </span>
              </>
            )}
          </div>

          {/* Risk warning */}
          <div className="flex items-start gap-3 bg-foreground/[0.03] rounded-lg p-3">
            <svg className="w-4 h-4 text-foreground/40 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <div className="text-xs text-foreground/50 leading-relaxed">
              <span className="font-semibold text-foreground/70">Risk Disclosure:</span> Trading involves substantial risk of loss. Past performance does not guarantee future results. All returns shown are based on live on-chain data and are net of fees. Only invest capital you can afford to lose. This is not financial advice.
            </div>
          </div>
        </div>

        {/* ━━━ 5. TABS — All / Deposits / Activity / Stats ━━━ */}
        <div className="border border-border rounded-xl overflow-hidden">
          <PoolTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            counts={tabCounts}
          />
          <div className="p-5">
            {renderTabContent()}
          </div>
        </div>

        <TradeHistoryTable
          trades={tradeHistoryData?.trades ?? []}
          blockExplorer={networkConfig.blockExplorer}
        />
        <LivePerformancePanel data={livePerformanceData} />
        <OpenPositionsPanel data={positionsData} />
        <InvestorReportCard
          report={investorReportData?.report}
          isLoading={investorReportLoading}
          isFallback={investorReportData?.isFallback}
          livePerformance={livePerformanceData}
        />

        {/* ━━━ 6. MANAGER ACTIONS (for manager/trader — hidden from regular users) ━━━ */}
        {isConnectedStrict && isManagerOrTrader && (
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Manager Actions</h3>
                <div className="text-xs text-muted">
                  {isManager ? "You are the vault manager." : isManagerOrTrader ? "You are the vault trader." : "Connect with the manager wallet to edit vault settings."}
                </div>
              </div>
              {onchainManager && (
                <div className="text-[11px] text-muted">
                  Manager: {(onchainManager as string).slice(0, 6)}…{(onchainManager as string).slice(-4)}
                </div>
              )}
            </div>

            {chainId === 42161 && gmxMarkets.length > 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-muted">
                  Enable GMX V2 markets for this vault. These are non-deposit assets.
                </p>
                {!isManagerOrTrader && (
                  <div className="text-xs text-muted">
                    Connect as the vault manager or trader to enable GMX markets.
                  </div>
                )}
                <div className="space-y-2">
                  {gmxMarkets.map((market) => {
                    const enabled = gmxSupportedMap.get(market.address.toLowerCase());
                    const selected = selectedGmxMarkets.includes(market.address);
                    return (
                      <button
                        key={market.address}
                        type="button"
                        onClick={() => toggleGmxMarket(market.address)}
                        disabled={!isManagerOrTrader || !managerLogic || enabled}
                        className={`w-full flex items-center justify-between p-3 rounded-lg border transition-all duration-200 ${enabled
                          ? "bg-surface border-border opacity-70 cursor-not-allowed"
                          : selected
                            ? "bg-accent/10 border-accent/40"
                            : "bg-background-secondary hover:bg-muted/10 border-transparent"
                          }`}
                      >
                        <div className="text-left">
                          <div className="text-sm font-medium">{market.symbol}</div>
                          <div className="text-[11px] text-muted font-mono">
                            {market.address.slice(0, 10)}…{market.address.slice(-4)}
                          </div>
                        </div>
                        <span className={`text-xs ${enabled ? "text-green-400" : selected ? "text-accent" : "text-muted"}`}>
                          {enabled ? "Enabled" : selected ? "Selected" : "Select"}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {gmxSupportedLoading && <div className="text-xs text-muted">Checking current GMX market status...</div>}
                <button
                  className="btn-primary w-full"
                  onClick={handleEnableGmxMarkets}
                  disabled={!isManagerOrTrader || !managerLogic || selectedGmxMarkets.length === 0 || isGmxSubmitting}
                >
                  {isGmxSubmitting ? "Submitting..." : "Add Selected GMX Markets"}
                </button>
              </div>
            ) : (
              <div className="text-xs text-muted">
                GMX market enablement is available on Arbitrum vaults.
              </div>
            )}

            {/* Set Trader Section */}
            <div className="border-t border-border pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Trader Setup</div>
                {isAtlasTraderSet ? (
                  <span className="text-xs text-green-400">✓ Atlas Bot Active</span>
                ) : hasNoTrader ? (
                  <span className="text-xs text-amber-400">⚠ No trader set</span>
                ) : (
                  <span className="text-xs text-muted">Custom trader</span>
                )}
              </div>
              {onchainTrader && onchainTrader !== "0x0000000000000000000000000000000000000000" && (
                <div className="text-xs text-muted">
                  Current trader: <span className="font-mono">{(onchainTrader as string).slice(0, 10)}…{(onchainTrader as string).slice(-6)}</span>
                </div>
              )}
              {isManager && (
                <div className="space-y-2">
                  {walletChain?.id !== chainId && (
                    <div className="text-xs text-amber-400 bg-amber-400/10 rounded-lg p-2">
                      ⚠️ Wallet on {walletChain?.name || 'wrong network'}. Will switch to {networkConfig?.name || 'Arbitrum'} when setting trader.
                    </div>
                  )}
                  {!isAtlasTraderSet && (
                    <button
                      className="btn-primary w-full text-sm"
                      onClick={() => handleSetTrader(BACKEND_TRADER_ADDRESS)}
                      disabled={isSettingTrader || !BACKEND_TRADER_ADDRESS}
                    >
                      {isSettingTrader ? "Setting..." : "Enable Atlas Bot Trading"}
                    </button>
                  )}
                  <div className="text-xs text-muted text-center">or set custom trader:</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={traderAddressInput}
                      onChange={(e) => setTraderAddressInput(e.target.value)}
                      placeholder="0x... trader address"
                      className="flex-1 bg-surface rounded px-3 py-2 text-xs font-mono"
                      disabled={isSettingTrader}
                    />
                    <button
                      className="btn-ghost px-3 py-2 text-xs"
                      onClick={() => handleSetTrader(traderAddressInput)}
                      disabled={isSettingTrader || !traderAddressInput}
                    >
                      Set
                    </button>
                  </div>
                  <p className="text-[10px] text-muted">
                    The trader can execute trades on behalf of the vault, but cannot withdraw funds.
                  </p>
                </div>
              )}
              {!isManager && (
                <p className="text-xs text-muted">Connect with the manager wallet to set the trader.</p>
              )}
            </div>

            {/* Fund WETH */}
            {isManager && chainId === 42161 && (
              <div className="border-t border-border pt-4 space-y-3">
                <div className="text-sm font-semibold">Fund WETH for Execution Fees</div>
                <p className="text-[11px] text-muted">
                  GMX trades require WETH for execution fees (~0.0001 ETH per trade). This transfers WETH directly to
                  the vault — <strong>no shares are minted</strong>.
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={wethFundAmount}
                    onChange={(e) => setWethFundAmount(e.target.value)}
                    placeholder="0.01"
                    className="flex-1 bg-surface rounded px-3 py-2 text-xs font-mono"
                    disabled={isFundingWeth}
                  />
                  <button
                    className="btn-primary px-4 py-2 text-xs"
                    onClick={handleFundWeth}
                    disabled={isFundingWeth || !wethFundAmount}
                  >
                    {isFundingWeth ? "Sending..." : "Fund WETH"}
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-border pt-4 space-y-2 opacity-60">
              <div className="text-sm font-semibold">Fee Management (Coming Soon)</div>
              <button className="btn-ghost w-full cursor-not-allowed" disabled>Mint Fees</button>
              <div className="grid grid-cols-2 gap-2">
                <input className="bg-surface rounded px-2 py-1 text-xs cursor-not-allowed" placeholder="Perf fee (bps)" disabled />
                <input className="bg-surface rounded px-2 py-1 text-xs cursor-not-allowed" placeholder="Mgmt fee (bps)" disabled />
                <input className="bg-surface rounded px-2 py-1 text-xs cursor-not-allowed" placeholder="Entry fee (bps)" disabled />
                <input className="bg-surface rounded px-2 py-1 text-xs cursor-not-allowed" placeholder="Exit fee (bps)" disabled />
              </div>
              <button className="btn-ghost w-full text-sm cursor-not-allowed" disabled>Announce Fees (14d)</button>
              <button className="btn-ghost w-full text-sm cursor-not-allowed" disabled>Commit Fees</button>
            </div>

            {/* Current supported assets */}
            <div className="space-y-2">
              <div className="text-sm font-semibold">Current Supported Assets (on-chain)</div>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(currentSupportedAssets) && currentSupportedAssets.length > 0 ? (
                  (currentSupportedAssets as Array<{ asset: string; isDeposit: boolean }>).map((a) => {
                    const meta = getAssetMeta(a.asset, chainId);
                    const gmxMeta = gmxMarkets.find((m) => m.address.toLowerCase() === a.asset.toLowerCase());
                    const label = meta?.symbol || gmxMeta?.symbol || `${a.asset.slice(0, 6)}…${a.asset.slice(-4)}`;
                    return (
                      <span
                        key={a.asset}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-surface border border-border rounded-full text-xs font-medium"
                      >
                        {label}
                        {a.isDeposit && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-green-500/15 text-green-300 text-[10px]">
                            deposit
                          </span>
                        )}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-xs text-muted">Loading…</span>
                )}
              </div>
            </div>

            <SignalFeedPanel
              items={signalLogQuery.data?.pages.flatMap((page) => page.data) ?? []}
              hasMore={Boolean(signalLogQuery.hasNextPage)}
              isLoadingMore={signalLogQuery.isFetchingNextPage}
              onLoadMore={() => {
                void signalLogQuery.fetchNextPage();
              }}
            />
            {!healthSignature ? (
              <button
                type="button"
                onClick={() => {
                  void handleAuthorizeHealth();
                }}
                disabled={isSigningHealth}
                className="text-xs px-3 py-1.5 rounded bg-surface hover:bg-surface/80 disabled:opacity-50"
              >
                {isSigningHealth ? "Authorizing..." : "Authorize Vault Health"}
              </button>
            ) : null}
            <VaultHealthPanel data={healthData} />
          </div>
        )}

        {/* ━━━ FOOTER DISCLAIMER ━━━ */}
        <div className="pt-6 border-t border-border text-center text-xs text-muted">
          Atlas vaults involve significant risk. Live and simulated performance do not guarantee future results.
          <br />
          Only deposit funds you can afford to lose.
        </div>
      </div>
    </div >
  );
}
