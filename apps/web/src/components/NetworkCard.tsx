"use client";

import { type NetworkConfig } from "@/config/networks";

interface NetworkCardProps {
  network: NetworkConfig;
  isSelected: boolean;
  onSelect: () => void;
  onAssetsClick?: () => void;
}

// Network icon components
const NetworkIcon = ({ chainId, className = "w-12 h-12" }: { chainId: number; className?: string }) => {
  switch (chainId) {
    case 1: // Ethereum
      return (
        <div className={`${className} rounded-full bg-blue-500/20 dark:bg-blue-500/30 flex items-center justify-center`}>
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <path fill="#627EEA" d="M16 0L5 16l11 6.5L27 16 16 0z"/>
            <path fill="#627EEA" opacity="0.6" d="M16 22.5L5 16l11 16 11-16-11 6.5z"/>
          </svg>
        </div>
      );
    case 137: // Polygon
      return (
        <div className={`${className} rounded-full bg-purple-500/20 dark:bg-purple-500/30 flex items-center justify-center`}>
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <path fill="#8247E5" d="M21.6 13.5l-4.8-2.8a1.8 1.8 0 00-1.6 0l-4.8 2.8a1.6 1.6 0 00-.8 1.4v5.6c0 .6.3 1.1.8 1.4l4.8 2.8c.5.3 1.1.3 1.6 0l4.8-2.8c.5-.3.8-.8.8-1.4v-5.6c0-.6-.3-1.1-.8-1.4z"/>
          </svg>
        </div>
      );
    case 10: // Optimism
      return (
        <div className={`${className} rounded-full bg-red-500/20 dark:bg-red-500/30 flex items-center justify-center`}>
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <circle fill="#FF0420" cx="16" cy="16" r="12"/>
            <text x="16" y="20" textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">OP</text>
          </svg>
        </div>
      );
    case 42161: // Arbitrum
      return (
        <div className={`${className} rounded-full bg-blue-500/20 dark:bg-cyan-500/30 flex items-center justify-center`}>
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <path fill="#28A0F0" d="M16 4L6 16l10 12 10-12L16 4z"/>
            <path fill="#96BEDC" d="M16 10l-5 6 5 6 5-6-5-6z"/>
          </svg>
        </div>
      );
    case 8453: // Base
      return (
        <div className={`${className} rounded-full bg-blue-600/20 dark:bg-blue-600/30 flex items-center justify-center`}>
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <circle fill="white" cx="16" cy="16" r="8"/>
            <circle fill="#0052FF" cx="16" cy="16" r="4"/>
          </svg>
        </div>
      );
    default:
      return (
        <div className={`${className} rounded-full bg-muted/20 flex items-center justify-center`}>
          <span className="text-muted font-bold">?</span>
        </div>
      );
  }
};

// Feature check icon
const CheckIcon = () => (
  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
  </svg>
);

// External link icon
const ExternalLinkIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

// DApp logo placeholder
const DAppLogo = ({ name }: { name: string }) => {
  const colors: Record<string, string> = {
    "1inch": "bg-red-500/20 text-red-500",
    "Aave": "bg-purple-500/20 text-purple-400",
    "Aerodrome": "bg-blue-500/20 text-blue-400",
    "Compound": "bg-green-500/20 text-green-400",
    "Fluid": "bg-cyan-500/20 text-cyan-400",
    "KyberSwap": "bg-emerald-500/20 text-emerald-400",
    "Odos": "bg-yellow-500/20 text-yellow-400",
    "PancakeSwap": "bg-amber-500/20 text-amber-400",
    "Pendle": "bg-teal-500/20 text-teal-400",
    "Toros": "bg-indigo-500/20 text-indigo-400",
    "Uniswap": "bg-pink-500/20 text-pink-400",
    "Velodrome": "bg-slate-500/20 text-slate-400",
  };

  return (
    <div
      className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold ${colors[name] || "bg-muted/20 text-muted"}`}
      title={name}
    >
      {name.slice(0, 2)}
    </div>
  );
};

export function NetworkCard({
  network,
  isSelected,
  onSelect,
  onAssetsClick,
}: NetworkCardProps) {
  const isComingSoon = network.comingSoon === true;

  return (
    <div
      onClick={isComingSoon ? undefined : onSelect}
      className={`
        relative p-6 rounded-2xl border-2
        transition-all duration-200 ease-out
        bg-card
        ${isComingSoon
          ? "opacity-50 cursor-not-allowed border-border/50"
          : isSelected
            ? "border-accent shadow-md shadow-accent/20 cursor-pointer hover:shadow-lg hover:-translate-y-1"
            : "border-border cursor-pointer hover:shadow-lg hover:-translate-y-1 hover:border-muted"
        }
      `}
    >
      {/* Coming Soon badge or Selected indicator */}
      {isComingSoon ? (
        <div className="absolute top-3 right-3 z-10">
          <div className="px-3 py-1 rounded-full bg-muted/80 backdrop-blur-sm text-muted text-xs font-medium border border-border/50">
            Coming Soon
          </div>
        </div>
      ) : isSelected && (
        <div className="absolute top-3 right-3 z-10">
          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center shadow-lg">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
        </div>
      )}

      {/* Network icon */}
      <div className="flex justify-center mb-4 relative">
        <NetworkIcon chainId={network.chainId} />
      </div>

      {/* Network name with explorer link */}
      <div className="flex items-center justify-center gap-2 mb-4">
        <h3 className="text-lg font-semibold">{network.name}</h3>
        <a
          href={network.blockExplorer}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-muted hover:text-accent transition-colors"
        >
          <ExternalLinkIcon />
        </a>
      </div>

      {/* Features list or Coming Soon message */}
      {isComingSoon ? (
        <div className="text-center py-4 mb-4">
          <p className="text-sm text-muted">Coming soon to this network</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 mb-4">
            {network.features.map((feature) => (
              <div key={feature} className="flex items-center gap-2">
                <CheckIcon />
                <span className="text-sm text-muted">{feature}</span>
              </div>
            ))}
          </div>

          {/* Separator */}
          <div className="flex justify-center py-2">
            <svg className="w-4 h-4 text-muted/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          </div>

          {/* DApp logos */}
          <div className="flex flex-wrap gap-2 justify-center mb-4">
            {network.dapps.slice(0, 6).map((dapp) => (
              <DAppLogo key={dapp} name={dapp} />
            ))}
            {network.dapps.length > 6 && (
              <div className="w-8 h-8 rounded-full bg-muted/20 flex items-center justify-center text-xs text-muted">
                +{network.dapps.length - 6}
              </div>
            )}
          </div>

          {/* Assets link */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAssetsClick?.();
            }}
            className="w-full text-center text-sm text-accent hover:text-accent/80 font-medium transition-colors"
          >
            Assets Available
          </button>
        </>
      )}
    </div>
  );
}
