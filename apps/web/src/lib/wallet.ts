"use client";
import { arbitrum, base } from "wagmi/chains";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { fallback, http } from "viem";

function getRequiredWalletConnectProjectId(): string {
  const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error(
      "Missing NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID. Configure a valid WalletConnect project ID before starting the web app.",
    );
  }
  return projectId;
}
const walletConnectProjectId = getRequiredWalletConnectProjectId();

const uniq = (values: Array<string | undefined | null>) => {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    const value = (v ?? "").trim();
    if (!value) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    out.push(value);
  }
  return out;
};

// Avoid relying on a single public RPC (rate limits cause 429s).
// You can override with:
// - NEXT_PUBLIC_BASE_RPC_URL / NEXT_PUBLIC_BASE_RPC_URLS
// - NEXT_PUBLIC_ARBITRUM_RPC_URL / NEXT_PUBLIC_ARBITRUM_RPC_URLS
const baseRpcUrls = uniq([
  ...(process.env.NEXT_PUBLIC_BASE_RPC_URLS?.split(",") ?? []),
  process.env.NEXT_PUBLIC_BASE_RPC_URL,
  // Known public fallbacks (best-effort)
  "https://base.llamarpc.com",
  "https://1rpc.io/base",
  "https://base-rpc.publicnode.com",
  // Keep base.org last because it rate-limits (429) frequently
  "https://mainnet.base.org",
]);

const arbitrumRpcUrls = uniq([
  ...(process.env.NEXT_PUBLIC_ARBITRUM_RPC_URLS?.split(",") ?? []),
  process.env.NEXT_PUBLIC_ARBITRUM_RPC_URL,
  // Official Arbitrum RPC (most reliable)
  "https://arb1.arbitrum.io/rpc",
  // Public RPCs (fallbacks)
  "https://arbitrum.publicnode.com",
  "https://arbitrum-one.publicnode.com",
  "https://arbitrum.llamarpc.com",
  "https://1rpc.io/arb",
]);

const wagmiAdapter = new WagmiAdapter({
  projectId: walletConnectProjectId,
  networks: [arbitrum, base],
  ssr: true,
  transports: {
    [base.id]: fallback(baseRpcUrls.map((url) => http(url))),
    [arbitrum.id]: fallback(arbitrumRpcUrls.map((url) => http(url))),
  },
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;
export const appKit = wagmiAdapter;
export { walletConnectProjectId };
