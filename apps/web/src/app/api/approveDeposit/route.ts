import { NextRequest, NextResponse } from "next/server";
import { ethers } from "ethers";
import { Dhedge, Network } from "@dhedge/v2-sdk";

const getProvider = () => {
  const rpc = process.env.NEXT_PUBLIC_BASE_RPC_URL;
  if (!rpc) throw new Error("NEXT_PUBLIC_BASE_RPC_URL not configured");
  return new ethers.providers.JsonRpcProvider(rpc);
};

export async function POST(request: NextRequest) {
  try {
    // Note: approveDeposit should be called client-side using wagmi
    // This endpoint is kept for backward compatibility
    // Frontend now uses wagmi's writeContractAsync directly with erc20Abi
    return NextResponse.json(
      { 
        status: "fail", 
        msg: "approveDeposit should be executed client-side using wagmi. See frontend implementation." 
      },
      { status: 400 }
    );

    // Uncomment if you have a backend service with private key:
    /*
    const searchParams = request.nextUrl.searchParams;
    const poolAddress = searchParams.get("pool");
    const body = await request.json();
    
    if (!poolAddress) {
      return NextResponse.json(
        { status: "fail", msg: "pool parameter required" },
        { status: 400 }
      );
    }

    const provider = getProvider();
    const wallet = new ethers.Wallet(process.env.PRIVATE_KEY!, provider);
    const dhedge = new Dhedge(wallet, Network.BASE);
    const pool = await dhedge.loadPool(poolAddress);
    const tx = await pool.approveDeposit(body.asset, ethers.constants.MaxUint256);
    
    return NextResponse.json({ status: "success", msg: tx.hash });
    */
  } catch (err: any) {
    return NextResponse.json(
      { status: "fail", msg: err?.message || err },
      { status: 400 }
    );
  }
}
