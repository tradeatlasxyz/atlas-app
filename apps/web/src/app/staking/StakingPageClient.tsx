"use client";

import { useMemo } from "react";
import { ethers } from "ethers";
import { useChainId, useSwitchChain } from "wagmi";
import { Nav } from "@/components/nav";
import { StakingCalculator } from "@/components/StakingCalculator";
import { LockTiersTable } from "@/components/LockTiersTable";
import { RevenueStats } from "@/components/RevenueStats";
import { StakingDashboard } from "@/components/staking";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { resolveChainId } from "@/lib/network-utils";
import { networkList } from "@/config/networks";
import { DOCS_URL } from "@/config/brand";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";

export default function StakingPageClient() {
  const { address, isConnectedStrict, walletClient } = useWalletConnectionState();
  const router = useRouter();
  const searchParams = useSearchParams();
  const walletChainId = useChainId();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();

  const networkParam = searchParams.get("network");
  const selectedChainId = resolveChainId(networkParam);

  const selectedNetwork = useMemo(
    () => networkList.find((n) => n.chainId === selectedChainId) ?? networkList[0],
    [selectedChainId]
  );
  const needsSwitch = isConnectedStrict && walletChainId !== selectedChainId;

  // IMPORTANT: don't rely on window.ethereum (WalletConnect/AppKit often won't set it).
  // Use wagmi's walletClient which works across injected + WalletConnect.
  const signer = useMemo(() => {
    if (!isConnectedStrict || !walletClient) return null;
    const provider = new ethers.providers.Web3Provider(walletClient as any);
    const signerAddress = walletClient.account?.address;
    return signerAddress ? provider.getSigner(signerAddress) : provider.getSigner();
  }, [isConnectedStrict, walletClient]);

  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Hero */}
      <section className="py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="inline-block px-4 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
              Real Yield Staking
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-light tracking-tight leading-[0.95] mb-6">
              Stake $ATLAS,{" "}
              <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">Earn USDC</span>
            </h1>
            <p className="text-lg text-muted">
              Earn real yield from vault performance fees. Lock longer to boost your share of protocol revenue.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="pb-20">
        <div className="max-w-7xl mx-auto px-4">
          {/* Network Selector */}
          <div className="mb-8 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-sm text-muted">
              Network: <span className="font-semibold text-foreground">{selectedNetwork?.name}</span>
            </div>
            <div className="flex gap-2">
              {networkList.map((n) => (
                <button
                  key={n.chainId}
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                    n.chainId === selectedChainId
                      ? "bg-foreground/10 border-foreground/20 text-foreground"
                      : "bg-transparent border-border hover:bg-foreground/5 text-muted"
                  }`}
                  onClick={() => router.push(`/staking?network=${n.chainId}`)}
                >
                  {n.name}
                </button>
              ))}
            </div>
          </div>

          {needsSwitch && (
            <div className="mb-6 card p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-sm text-muted">
                Your wallet is connected to <span className="font-semibold">{walletChainId}</span>. Switch to{" "}
                <span className="font-semibold">{selectedChainId}</span> to stake on {selectedNetwork?.name}.
              </div>
              <button
                className="btn-primary px-4 py-2 rounded-full disabled:opacity-50"
                disabled={isSwitching}
                onClick={async () => {
                  await switchChainAsync({ chainId: selectedChainId });
                }}
              >
                {isSwitching ? "Switching…" : "Switch Network"}
              </button>
            </div>
          )}

          <div className="mb-12">
            <StakingDashboard userAddress={isConnectedStrict ? address ?? null : null} signer={signer} chainId={selectedChainId} />
          </div>

          <div className="mb-12">
            <RevenueStats />
          </div>

          {/* Calculator and Tiers */}
          <div className="grid lg:grid-cols-2 gap-8 mb-12">
            <StakingCalculator />
            <LockTiersTable />
          </div>

          {/* CTA */}
          <section className="py-16 bg-background-secondary rounded-2xl">
            <div className="max-w-7xl mx-auto px-4 text-center">
              <h2 className="text-2xl md:text-3xl font-display font-light tracking-tight mb-4">Ready to earn real yield?</h2>
              <p className="text-muted mb-8 max-w-xl mx-auto">
                Join thousands of stakers earning USDC from vault performance fees.
              </p>
              <div className="flex flex-wrap gap-4 justify-center">
                <button className="btn-primary px-8 py-4 rounded-full font-semibold">Start Staking</button>
                <Link href={DOCS_URL} className="btn-ghost px-8 py-4 rounded-full font-semibold">
                  Learn More
                </Link>
              </div>
            </div>
          </section>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-muted">
          <p>Staking involves risk. APY is variable and not guaranteed.</p>
        </div>
      </footer>
    </div>
  );
}
