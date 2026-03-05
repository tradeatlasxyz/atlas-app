import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getProvider } from "@/lib/dhedge-readonly";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";
import { getPoolReturns } from "@/lib/historical-prices";

// Force dynamic to ensure Vercel recognizes this as a dynamic route
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function totalSupply() view returns (uint256)",
];

const POOL_LOGIC_ABI = ["function poolManagerLogic() view returns (address)"];
const MANAGER_LOGIC_ABI = ["function totalFundValue() view returns (uint256)"];

const FACTORY_ABI = ["function getManagedPools(address manager) view returns (address[])"];

const fetchTvlUsd = async (poolAddress: string, provider: ethers.providers.Provider) => {
  try {
    const pool = new ethers.Contract(poolAddress, POOL_LOGIC_ABI, provider);
    const managerLogic = await pool.poolManagerLogic();
    if (!managerLogic || managerLogic === ethers.constants.AddressZero) return 0;
    const manager = new ethers.Contract(managerLogic, MANAGER_LOGIC_ABI, provider);
    const fundValue: ethers.BigNumber = await manager.totalFundValue();
    return Number(ethers.utils.formatUnits(fundValue, 18));
  } catch {
    return 0;
  }
};

const computeScore = (tvl: number, returns1m: number) => {
  const volatility = Math.abs(returns1m) / 4;
  const riskScore = Math.round(Math.min(100, Math.max(0, volatility * 5)));
  const rawScore = Math.round(
    Math.min(1000, Math.max(0, (tvl / 1000) * 0.3 + (returns1m || 0) * 10 * 0.5 + (100 - riskScore) * 0.2)),
  );
  const aiScore = Math.round(Math.min(100, Math.max(0, rawScore / 10)));
  return { riskScore, score: rawScore, aiScore };
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ address: string }> }) {
  try {
    const { address: managerAddress } = await params;
    const networkParam = request.nextUrl.searchParams.get("network");
    const chainId = resolveChainId(networkParam);
    const networkConfig = resolveNetworkConfig(networkParam);

    // Validate address format
    if (!managerAddress || !ethers.utils.isAddress(managerAddress)) {
      return NextResponse.json({
        status: "fail",
        msg: "Invalid address format",
        pools: [],
      });
    }
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json({
        status: "fail",
        msg: "Supported networks: Base (8453) and Arbitrum (42161)",
        pools: [],
      });
    }

    let provider;
    try {
      provider = getProvider(chainId);
    } catch (e: any) {
      console.error("Failed to get provider:", e?.message);
      return NextResponse.json({
        status: "partial",
        pools: [],
        error: "Failed to connect to blockchain",
      });
    }

    // Get managed pools directly from factory contract
    let managedPools: string[] = [];
    try {
      const factory = new ethers.Contract(networkConfig.factoryAddress, FACTORY_ABI, provider);
      managedPools = await factory.getManagedPools(managerAddress);
      console.log(`Found ${managedPools.length} managed pools for ${managerAddress}`);
    } catch (e: any) {
      console.error("Error getting managed pools:", e?.message);
      return NextResponse.json({
        status: "partial",
        pools: [],
        error: "Failed to fetch managed pools from contract",
      });
    }

    if (managedPools.length === 0) {
      return NextResponse.json({
        status: "success",
        pools: [],
      });
    }

    // Fetch pool details - FAST VERSION: just name/symbol, skip TVL/returns for speed
    const pools = await Promise.all(
      managedPools.map(async (poolAddr) => {
        try {
          const erc20 = new ethers.Contract(poolAddr, ERC20_ABI, provider);

          // Fetch name and symbol with timeout
          const timeoutPromise = new Promise<[string, string]>((_, reject) =>
            setTimeout(() => reject(new Error("timeout")), 5000),
          );

          const [name, symbol] = await Promise.race([Promise.all([erc20.name(), erc20.symbol()]), timeoutPromise]);

          const tvl = await Promise.race<number>([
            fetchTvlUsd(poolAddr, provider),
            new Promise<number>((resolve) => setTimeout(() => resolve(0), 4000)),
          ]);

          const totalSupply = await Promise.race<ethers.BigNumber>([
            erc20.totalSupply(),
            new Promise<ethers.BigNumber>((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
          ]).catch(() => null);
          const supply = totalSupply && totalSupply.gt(0) ? Number(ethers.utils.formatUnits(totalSupply, 18)) : 0;
          const sharePrice = supply > 0 ? tvl / supply : 1;

          const returns = await Promise.race([
            getPoolReturns(poolAddr, sharePrice, { chainId, blockLookback: 200_000 }),
            new Promise<{ returns24h: number; returns1w: number; returns1m: number; historicalDataPoints: number }>(
              (resolve) =>
                setTimeout(() => resolve({ returns24h: 0, returns1w: 0, returns1m: 0, historicalDataPoints: 0 }), 6000),
            ),
          ]);
          const scoreParts = computeScore(tvl, returns.returns1m);

          return {
            address: poolAddr,
            name,
            symbol,
            tvl,
            returns24h: returns.returns24h,
            returns1w: returns.returns1w,
            returns1m: returns.returns1m,
            riskScore: scoreParts.riskScore,
            score: scoreParts.score,
            aiScore: scoreParts.aiScore,
            network: chainId,
          };
        } catch (e) {
          console.error(`Error processing pool ${poolAddr}:`, e);
          // Return basic info even on error
          return {
            address: poolAddr,
            name: `Vault ${poolAddr.slice(0, 6)}...${poolAddr.slice(-4)}`,
            symbol: "VAULT",
            tvl: 0,
            returns24h: 0,
            returns1w: 0,
            returns1m: 0,
            riskScore: 50,
            score: 0,
            aiScore: 0,
            network: chainId,
          };
        }
      }),
    );

    return NextResponse.json({
      status: "success",
      pools,
    });
  } catch (err: any) {
    console.error("Managed pools route error:", err?.message);
    return NextResponse.json({
      status: "partial",
      pools: [],
      error: err?.message || "Unknown error",
    });
  }
}
