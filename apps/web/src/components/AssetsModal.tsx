"use client";

import Image from "next/image";
import { useState, useMemo } from "react";
import { type NetworkConfig, assetCategories } from "@/config/networks";

interface AssetsModalProps {
  network: NetworkConfig;
  onClose: () => void;
}

// Token icon component that fetches from trust wallet assets
function TokenIcon({ symbol, address }: { symbol: string; address: string }) {
  const [imgError, setImgError] = useState(false);

  // Try to get icon from trust wallet assets or other sources
  const iconUrl = useMemo(() => {
    // Common token address to icon mapping
    const checksumAddress = address.toLowerCase();
    return `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/assets/${checksumAddress}/logo.png`;
  }, [address]);

  if (imgError) {
    // Fallback to gradient with initials
    return (
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent to-accent2 flex items-center justify-center text-xs text-black font-bold">
        {symbol.slice(0, 2)}
      </div>
    );
  }

  return (
    <Image
      src={iconUrl}
      alt={symbol}
      width={32}
      height={32}
      className="rounded-full object-cover"
      onError={() => setImgError(true)}
      unoptimized
    />
  );
}

export function AssetsModal({ network, onClose }: AssetsModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("Crypto");
  const { assets } = network;

  // Group assets by category
  const assetsByCategory = useMemo(() => {
    const grouped: Record<string, typeof assets> = {};

    // Initialize all categories
    assetCategories.forEach((cat) => {
      grouped[cat] = [];
    });

    // Group assets
    assets.forEach((asset) => {
      const category = asset.category || "Crypto";
      if (grouped[category]) {
        grouped[category].push(asset);
      } else {
        grouped["Crypto"].push(asset);
      }
    });

    return grouped;
  }, [assets]);

  // Get count for each category
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    assetCategories.forEach((cat) => {
      counts[cat] = assetsByCategory[cat]?.length || 0;
    });
    return counts;
  }, [assetsByCategory]);

  // Filter to categories that have assets
  const activeCategories = assetCategories.filter(
    (cat) => categoryCounts[cat] > 0
  );

  // Current category assets
  const currentAssets = assetsByCategory[selectedCategory] || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-4xl max-h-[90dvh] sm:max-h-[90vh] overflow-hidden rounded-2xl border border-border shadow-2xl bg-modal-surface mx-2 sm:mx-4 animate-scale-in safe-area-inset-bottom">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                />
              </svg>
            </div>
            <h3 className="text-xl font-bold">{network.name} Assets</h3>
          </div>
          <button
            onClick={onClose}
            className="touch-target p-2 text-muted hover:text-foreground transition-colors rounded-lg hover:bg-muted/10"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 p-4 border-b border-border overflow-x-auto">
          {activeCategories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap
                transition-all duration-200
                ${
                  selectedCategory === category
                    ? "bg-accent text-accent-foreground"
                    : "bg-muted/10 text-muted hover:bg-muted/20"
                }
              `}
            >
              <span>{category}</span>
              <span
                className={`
                  px-2 py-0.5 rounded-full text-xs
                  ${
                    selectedCategory === category
                      ? "bg-surface-active"
                      : "bg-muted/20"
                  }
                `}
              >
                {categoryCounts[category]}
              </span>
            </button>
          ))}
        </div>

        {/* Asset Grid */}
        <div className="p-6 max-h-[calc(90dvh-220px)] sm:max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {currentAssets.map((asset) => (
              <div
                key={asset.address}
                className="flex items-center gap-3 p-3 bg-background-secondary rounded-xl hover:bg-muted/10 transition-colors cursor-pointer"
              >
                <TokenIcon symbol={asset.symbol} address={asset.address} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{asset.symbol}</p>
                  {asset.isDeposit && (
                    <span className="text-[10px] text-green-400">deposit</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {currentAssets.length === 0 && (
            <div className="text-center py-12 text-muted">
              No assets in this category
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex items-center justify-between p-4 border-t border-border bg-card">
          <p className="text-sm text-muted">
            {assets.length} total assets available
          </p>
          <button
            onClick={onClose}
            className="touch-target px-6 py-2 min-h-[44px] bg-accent text-accent-foreground rounded-full text-sm font-medium hover:brightness-110 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
