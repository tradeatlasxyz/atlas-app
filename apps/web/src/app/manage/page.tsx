"use client";

import { useState, useEffect } from "react";
import { Nav } from "@/components/nav";
import { NetworkCard } from "@/components/NetworkCard";
import { CreateVaultModal } from "@/components/CreateVaultModal";
import { AssetsModal } from "@/components/AssetsModal";
import { BrandLogo } from "@/components/BrandLogo";
import { networkList, type NetworkConfig } from "@/config/networks";
import { DEFAULT_CHAIN_ID } from "@/config/networks";
import { BRAND_NAME, DOCS_URL, HERO_HEADLINE } from "@/config/brand";
import { useWalletConnectionState } from "@/hooks/useWalletConnectionState";
import { useWalletConnectAction } from "@/hooks/useWalletConnectAction";

const NETWORK_STORAGE_KEY = "atlas-selected-network";

export default function ManagePage() {
  const { isConnectedStrict, isConnectionPending } = useWalletConnectionState();
  const { openWalletModal } = useWalletConnectAction();
  const [selectedNetwork, setSelectedNetwork] = useState<number>(DEFAULT_CHAIN_ID);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showAssetsModal, setShowAssetsModal] = useState<NetworkConfig | null>(null);

  // Load network from localStorage on mount to sync with header
  useEffect(() => {
    const stored = localStorage.getItem(NETWORK_STORAGE_KEY);
    if (stored) {
      const chainId = Number(stored);
      // Only set if it's a valid network from networkList
      if (networkList.some((n) => n.chainId === chainId)) {
        setSelectedNetwork(chainId);
      }
    }
  }, []);

  // Listen to network-changed event from header
  useEffect(() => {
    const handleNetworkChange = (event: CustomEvent<{ network: string }>) => {
      const chainId = Number(event.detail.network);
      if (networkList.some((n) => n.chainId === chainId)) {
        setSelectedNetwork(chainId);
      }
    };

    window.addEventListener("network-changed", handleNetworkChange as EventListener);
    return () => {
      window.removeEventListener("network-changed", handleNetworkChange as EventListener);
    };
  }, []);

  const handleCreateVault = () => {
    if (!isConnectedStrict) {
      void openWalletModal();
      return;
    }
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <Nav />
      </div>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-display font-light tracking-tight mb-4">
            Start Your Manager Journey
          </h1>
          <p className="text-lg text-muted max-w-2xl mx-auto">
            Create a vault to build your on-chain trading reputation, attract depositors, and accumulate revenue
          </p>
        </div>

        {/* Choose Network Section */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
            <p className="text-muted">Choose a network that suits you</p>
            <button
              onClick={handleCreateVault}
              className="btn-primary px-8 py-3 rounded-full"
            >
              {isConnectedStrict ? "Create New Vault" : isConnectionPending ? "Connecting Wallet..." : "Connect Wallet to Create"}
            </button>
          </div>

          {/* Network Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
            {networkList.map((network) => (
              <NetworkCard
                key={network.chainId}
                network={network}
                isSelected={selectedNetwork === network.chainId}
                onSelect={() => {
                  if (!network.comingSoon) {
                    setSelectedNetwork(network.chainId);
                    // Sync with header by updating localStorage
                    localStorage.setItem(NETWORK_STORAGE_KEY, network.chainId.toString());
                    // Dispatch event for header to update
                    window.dispatchEvent(new CustomEvent("network-changed", { detail: { network: network.chainId.toString() } }));
                  }
                }}
                onAssetsClick={() => {
                  if (!network.comingSoon) {
                    setShowAssetsModal(network);
                  }
                }}
              />
            ))}
          </div>
        </div>

        {/* Info Section */}
        <div className="mt-16 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-accent/10 rounded-full">
            <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm text-accent">
              Select a network to see available features and supported assets
            </span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-20 border-t border-border">
        <div className="max-w-7xl mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <BrandLogo size={32} className="rounded-lg" />
              </div>
              <p className="text-sm text-muted">
                {HERO_HEADLINE}
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">INFO</h4>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href={DOCS_URL} target="_blank" rel="noreferrer" className="hover:text-accent transition-colors">Docs</a></li>
                <li><a href="/stats" className="hover:text-accent transition-colors">Stats</a></li>
                <li><a href="/blog" className="hover:text-accent transition-colors">Blog</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">GOV</h4>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href="https://snapshot.org" target="_blank" rel="noreferrer" className="hover:text-accent transition-colors">Proposals</a></li>
                <li><a href="https://snapshot.org" target="_blank" rel="noreferrer" className="hover:text-accent transition-colors">Voting</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">DEV</h4>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-accent transition-colors">GitHub</a></li>
                <li><a href={DOCS_URL} target="_blank" rel="noreferrer" className="hover:text-accent transition-colors">Audit</a></li>
              </ul>
            </div>
          </div>
          <div className="pt-10 text-center text-sm text-muted">
            <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Create Vault Modal */}
      <CreateVaultModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        selectedNetwork={selectedNetwork}
      />

      {/* Assets Modal - Updated to match dHEDGE UI */}
      {showAssetsModal && (
        <AssetsModal
          network={showAssetsModal}
          onClose={() => setShowAssetsModal(null)}
        />
      )}
    </div>
  );
}
