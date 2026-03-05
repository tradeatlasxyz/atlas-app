export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { getDhedgeReadOnly, getProvider } from "@/lib/dhedge-readonly";
import { resolveChainId, isSupportedChainId } from "@/lib/network-utils";

// Minimal ABI for getting composition from Atlas vaults
const POOL_MANAGER_LOGIC_ABI = ["function getSupportedAssets() view returns (tuple(address asset, bool isDeposit)[])"];

const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)",
];

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const poolAddress = searchParams.get("pool");
    const networkParam = searchParams.get("network");
    const chainId = resolveChainId(networkParam);

    if (!poolAddress) {
      return NextResponse.json({ status: "fail", msg: "pool parameter required" }, { status: 400 });
    }
    if (!isSupportedChainId(chainId)) {
      return NextResponse.json(
        { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
        { status: 400 },
      );
    }

    // Convert to checksummed address (lowercase first to fix bad checksums)
    let checksummedAddress: string;
    try {
      checksummedAddress = ethers.utils.getAddress(poolAddress.toLowerCase());
    } catch {
      return NextResponse.json({ status: "fail", msg: "Invalid address format" }, { status: 400 });
    }

    // Try dHEDGE SDK first
    try {
      const dhedge = getDhedgeReadOnly(chainId);
      const pool = await dhedge.loadPool(checksummedAddress);
      const composition = await pool.getComposition();
      return NextResponse.json({ status: "success", msg: composition });
    } catch (sdkErr: any) {
      console.warn("dHEDGE SDK failed, trying direct contract call:", sdkErr?.message);
    }

    // Fallback: query composition directly from contracts
    const provider = getProvider(chainId);

    // Get poolManagerLogic address from the pool
    const poolContract = new ethers.Contract(
      checksummedAddress,
      ["function poolManagerLogic() view returns (address)"],
      provider,
    );

    let managerLogicAddress: string;
    try {
      managerLogicAddress = await poolContract.poolManagerLogic();
    } catch {
      // If no poolManagerLogic, return empty composition
      return NextResponse.json({ status: "success", msg: [] });
    }

    // Get supported assets from manager logic
    const managerLogic = new ethers.Contract(managerLogicAddress, POOL_MANAGER_LOGIC_ABI, provider);

    let supportedAssets: any[];
    try {
      supportedAssets = await managerLogic.getSupportedAssets();
    } catch {
      return NextResponse.json({ status: "success", msg: [] });
    }

    // Get balances for each asset
    const composition = await Promise.all(
      supportedAssets.map(async (assetInfo: any) => {
        const assetAddress = assetInfo.asset;
        try {
          const token = new ethers.Contract(assetAddress, ERC20_ABI, provider);
          const [balance, decimals, symbol] = await Promise.all([
            token.balanceOf(checksummedAddress),
            token.decimals().catch(() => 18),
            token.symbol().catch(() => assetAddress.slice(0, 8)),
          ]);

          return {
            asset: assetAddress,
            balance: { _hex: balance._hex, type: "BigNumber" },
            isDeposit: assetInfo.isDeposit,
            decimals,
            symbol,
          };
        } catch {
          return {
            asset: assetAddress,
            balance: { _hex: "0x0", type: "BigNumber" },
            isDeposit: assetInfo.isDeposit,
            decimals: 18,
            symbol: assetAddress.slice(0, 8),
          };
        }
      }),
    );

    // Filter out zero balances
    const nonZero = composition.filter((c: any) => c.balance._hex !== "0x0" && c.balance._hex !== "0x00");

    return NextResponse.json({ status: "success", msg: nonZero.length > 0 ? nonZero : composition });
  } catch (err: any) {
    console.error("Composition error:", err);
    return NextResponse.json({ status: "fail", msg: err?.message || err }, { status: 400 });
  }
}
