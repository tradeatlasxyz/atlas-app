import { getRpcUrls } from "@/lib/network-provider";
import { resolveChainId, isSupportedChainId } from "@/lib/network-utils";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const networkParam = url.searchParams.get("network");
  const chainId = resolveChainId(networkParam);

  if (!isSupportedChainId(chainId)) {
    return Response.json(
      { status: "fail", msg: "Supported networks: Base (8453) and Arbitrum (42161)" },
      { status: 400 }
    );
  }

  const rpcUrl = getRpcUrls(chainId)[0];
  if (!rpcUrl) {
    return Response.json(
      { status: "fail", msg: "Missing RPC env var" },
      { status: 500 }
    );
  }

  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_chainId",
      params: [],
    }),
  });

  const body = await res.text();
  return Response.json({
    status: res.status,
    chainId,
    body: body.slice(0, 500),
  });
}
