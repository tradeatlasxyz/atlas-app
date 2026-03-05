import { erc20Abi, createPublicClient, http } from "viem";
import { base } from "wagmi/chains";

const client = createPublicClient({
  chain: base,
  transport: http(process.env.NEXT_PUBLIC_BASE_RPC_URL || "https://mainnet.base.org"),
});

export const fetchPoolMeta = async (address: string) => {
  try {
    const [name, symbol] = await Promise.all([
      client.readContract({ address: address as `0x${string}`, abi: erc20Abi, functionName: "name" }),
      client.readContract({ address: address as `0x${string}`, abi: erc20Abi, functionName: "symbol" }),
    ]);
    return { name: name as string, symbol: symbol as string };
  } catch {
    return { name: address.slice(0, 6) + "…", symbol: "POOL" };
  }
};
