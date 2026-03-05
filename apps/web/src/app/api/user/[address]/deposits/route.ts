import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getProvider } from "@/lib/dhedge-readonly";
import { fetchPriceUSD } from "@/lib/prices";
import { resolveChainId, resolveNetworkConfig, isSupportedChainId } from "@/lib/network-utils";

// Force dynamic to ensure Vercel recognizes this as a dynamic route
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ERC20_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
];

const POOL_EVENTS_ABI = [
  "event Deposit(address fundAddress,address investor,address assetDeposited,uint256 amountDeposited,uint256 valueDeposited,uint256 fundTokensReceived,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
  "event Withdrawal(address fundAddress,address investor,uint256 valueWithdrawn,uint256 fundTokensWithdrawn,uint256 totalInvestorFundTokens,uint256 fundValue,uint256 totalSupply,uint256 time)",
];

const FACTORY_ABI = ["function getDeployedFunds() view returns (address[])"];

// Known pools to always check (recently created or popular)
const KNOWN_POOLS: string[] = [
];

// Helper to get user's cost basis from Deposit/Withdrawal events
const getUserCostBasis = async (
  poolAddress: string,
  userAddress: string,
  userBalance: ethers.BigNumber,
  provider: ethers.providers.Provider
): Promise<{ costBasis: number; totalDeposited: number; totalWithdrawn: number }> => {
  try {
    const contract = new ethers.Contract(poolAddress, POOL_EVENTS_ABI, provider);
    
    const currentBlock = await provider.getBlockNumber();
    // Look back ~6 months of blocks to capture most user activity
    const fromBlock = Math.max(0, currentBlock - 1_000_000);
    
    // Query Deposit events for this user
    const depositFilter = contract.filters.Deposit(null, userAddress);
    const depositEvents = await contract.queryFilter(depositFilter, fromBlock, currentBlock);
    
    // Query Withdrawal events for this user
    const withdrawalFilter = contract.filters.Withdrawal(null, userAddress);
    const withdrawalEvents = await contract.queryFilter(withdrawalFilter, fromBlock, currentBlock);
    
    let totalDeposited = 0;
    let totalTokensDeposited = ethers.BigNumber.from(0);
    
    for (const event of depositEvents) {
      try {
        const args = event.args;
        if (!args) continue;
        
        // valueDeposited is the USD value at time of deposit
        const valueDeposited = args.valueDeposited;
        const tokensReceived = args.fundTokensReceived;
        
        if (valueDeposited) {
          totalDeposited += Number(ethers.utils.formatEther(valueDeposited));
        }
        if (tokensReceived) {
          totalTokensDeposited = totalTokensDeposited.add(tokensReceived);
        }
      } catch (e) {
        continue;
      }
    }
    
    let totalWithdrawn = 0;
    let totalTokensWithdrawn = ethers.BigNumber.from(0);
    
    for (const event of withdrawalEvents) {
      try {
        const args = event.args;
        if (!args) continue;
        
        const valueWithdrawn = args.valueWithdrawn;
        const tokensWithdrawn = args.fundTokensWithdrawn;
        
        if (valueWithdrawn) {
          totalWithdrawn += Number(ethers.utils.formatEther(valueWithdrawn));
        }
        if (tokensWithdrawn) {
          totalTokensWithdrawn = totalTokensWithdrawn.add(tokensWithdrawn);
        }
      } catch (e) {
        continue;
      }
    }
    
    // Calculate cost basis:
    // If user has withdrawn some tokens, we need to proportionally reduce their cost basis
    const netTokens = totalTokensDeposited.sub(totalTokensWithdrawn);
    
    let costBasis = totalDeposited - totalWithdrawn;
    
    // If they have more tokens than net (shouldn't happen but defensive)
    // or if we couldn't track all events, estimate based on current balance proportion
    if (netTokens.gt(0) && userBalance.gt(0)) {
      // Cost basis proportional to remaining tokens
      const balanceRatio = Number(ethers.utils.formatEther(userBalance)) / 
                          Number(ethers.utils.formatEther(netTokens));
      costBasis = (totalDeposited - totalWithdrawn) * Math.min(1, balanceRatio);
    }
    
    return {
      costBasis: Math.max(0, costBasis),
      totalDeposited,
      totalWithdrawn,
    };
  } catch (e) {
    return { costBasis: 0, totalDeposited: 0, totalWithdrawn: 0 };
  }
};

// Find pools where user has a balance
async function findUserPools(
  userAddress: string,
  provider: ethers.providers.Provider,
  factoryAddress: string
): Promise<string[]> {
  const verifiedPools: string[] = [];
  
  // Get pools from factory
  let factoryPools: string[] = [];
  try {
    const factory = new ethers.Contract(factoryAddress, FACTORY_ABI, provider);
    factoryPools = await factory.getDeployedFunds();
  } catch (e) {
    console.error("Error getting factory pools:", e);
  }
  
  // Combine factory pools with known pools
  const allPools = new Set<string>([
    ...factoryPools.map(p => p.toLowerCase()),
    ...KNOWN_POOLS.map(p => p.toLowerCase()),
  ]);
  
  console.log(`Checking ${allPools.size} pools for user ${userAddress}`);
  
  // Check balances in parallel (batch of 20 at a time)
  const poolArray = Array.from(allPools);
  const BATCH_SIZE = 20;
  
  for (let i = 0; i < poolArray.length; i += BATCH_SIZE) {
    const batch = poolArray.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (poolAddr) => {
        try {
          const contract = new ethers.Contract(poolAddr, ERC20_ABI, provider);
          const balance = await contract.balanceOf(userAddress);
          if (balance.gt(0)) {
            return poolAddr;
          }
        } catch {
          // Skip failed calls
        }
        return null;
      })
    );
    
    for (const addr of results) {
      if (addr) verifiedPools.push(addr);
    }
  }
  
  console.log(`Found ${verifiedPools.length} pools with balance`);
  return verifiedPools;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { address: string } }
) {
  try {
    const userAddress = params.address;
    const searchParams = request.nextUrl.searchParams;
    const networkParam = searchParams.get("network");
    const chainId = resolveChainId(networkParam);
    const networkConfig = resolveNetworkConfig(networkParam);
    
    // Validate address format
    if (!userAddress || !ethers.utils.isAddress(userAddress)) {
      return NextResponse.json({
        status: "fail",
        msg: "Invalid address format",
        deposits: [],
      });
    }
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json({
        status: "fail",
        msg: "Supported networks: Base (8453) and Arbitrum (42161)",
        deposits: [],
      });
    }

    let provider;
    try {
      provider = getProvider(chainId);
    } catch (e: any) {
      console.error("Failed to get provider:", e?.message);
      return NextResponse.json({
        status: "partial",
        deposits: [],
        error: "Failed to connect to blockchain",
      });
    }

    // Find pools user has deposited to via Transfer events (more efficient than scanning all pools)
    let userPools: string[] = [];
    try {
      userPools = await findUserPools(userAddress, provider, networkConfig.factoryAddress);
      console.log(`Found ${userPools.length} pools for user ${userAddress}:`, userPools);
    } catch (e: any) {
      console.error("Failed to find user pools:", e?.message);
    }

    if (userPools.length === 0) {
      return NextResponse.json({
        status: "success",
        deposits: [],
      });
    }

    let dhedge;
    try {
      dhedge = getDhedgeReadOnly(chainId);
    } catch (e: any) {
      console.error("Failed to initialize dHEDGE SDK:", e?.message);
      return NextResponse.json({
        status: "partial",
        deposits: [],
        error: "Failed to initialize SDK",
      });
    }

    const deposits = await Promise.all(
      userPools.map(async (poolAddr) => {
        try {
          const erc20 = new ethers.Contract(poolAddr, ERC20_ABI, provider);
          
          const [name, symbol, totalSupply, balance] = await Promise.all([
            erc20.name(),
            erc20.symbol(),
            erc20.totalSupply(),
            erc20.balanceOf(userAddress),
          ]);

          if (balance.eq(0)) return null;

          // Calculate TVL with real prices
          let tvl = 0;
          try {
            const pool = await dhedge.loadPool(poolAddr);
            const composition = await pool.getComposition();
            for (const item of composition) {
              try {
                const bal = BigInt((item as any).balance?._hex || (item as any).balance?.hex || item.balance);
                const decimals = (item as any).decimals || 18;
                const balFmt = Number(ethers.utils.formatUnits(bal, decimals));
                const price = await fetchPriceUSD(item.asset, chainId);
                tvl += balFmt * (price || 0);
              } catch (e) {
                continue;
              }
            }
          } catch (e) {
            console.error(`Failed to load pool ${poolAddr}:`, e);
          }
          
          const sharePrice = totalSupply.gt(0) && tvl > 0
            ? tvl / Number(ethers.utils.formatEther(totalSupply))
            : 1;
          const currentValue = Number(ethers.utils.formatEther(balance)) * sharePrice;

          // Get user's cost basis from historical events
          const { costBasis, totalDeposited, totalWithdrawn } = await getUserCostBasis(
            poolAddr, 
            userAddress,
            balance,
            provider
          );
          
          // Calculate PnL
          const pnl = costBasis > 0 ? currentValue - costBasis : 0;
          const pnlPercent = costBasis > 0 ? ((currentValue - costBasis) / costBasis) * 100 : 0;

          return {
            pool: poolAddr,
            name,
            symbol,
            balance: ethers.utils.formatEther(balance),
            sharePrice,
            value: currentValue,
            costBasis,
            totalDeposited,
            totalWithdrawn,
            pnl,
            pnlPercent,
          };
        } catch (e) {
          console.error(`Error processing pool ${poolAddr}:`, e);
          return null;
        }
      })
    );

    return NextResponse.json({
      status: "success",
      deposits: deposits.filter((d) => d !== null),
    });
  } catch (err: any) {
    console.error("User deposits route error:", err?.message);
    // Return valid JSON instead of 400 error
    return NextResponse.json({
      status: "partial",
      deposits: [],
      error: err?.message || "Unknown error",
    });
  }
}
