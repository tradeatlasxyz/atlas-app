"use client";

import { useState } from "react";
import { VaultTradingSetup } from "./VaultTradingSetup";

interface TradingSetupBannerProps {
  vaultAddress: string;
  poolManagerLogicAddress: string;
  /** Factory address for asset validation */
  factoryAddress: string;
  traderAddress: string | null;
  isManager: boolean;
  /** Chain ID of the vault (defaults to 42161/Arbitrum) */
  chainId?: number;
  onSetupComplete?: () => void;
}

const BACKEND_TRADER_ADDRESS = process.env.NEXT_PUBLIC_BACKEND_TRADER_ADDRESS || "";

export function TradingSetupBanner({
  vaultAddress,
  poolManagerLogicAddress,
  factoryAddress,
  traderAddress,
  isManager,
  chainId,
  onSetupComplete,
}: TradingSetupBannerProps) {
  const [showSetupModal, setShowSetupModal] = useState(false);

  // Don't show if not manager
  if (!isManager) return null;

  // Check if trading is already set up
  const isTraderSet = traderAddress && 
    BACKEND_TRADER_ADDRESS && 
    traderAddress.toLowerCase() === BACKEND_TRADER_ADDRESS.toLowerCase();

  // Don't show if already set up
  if (isTraderSet) return null;

  // No backend trader configured
  if (!BACKEND_TRADER_ADDRESS) return null;

  return (
    <>
      {/* Banner */}
      <div className="card p-4 bg-gradient-to-r from-accent/10 to-accent2/10 border-accent/30">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <h4 className="font-semibold text-sm">Enable Automated Trading</h4>
              <p className="text-xs text-muted">
                Set up the Atlas trading bot to automatically execute your strategy.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowSetupModal(true)}
            className="btn-primary touch-target min-h-[44px] px-4 py-2 text-sm whitespace-nowrap"
          >
            Set Up Now
          </button>
        </div>
      </div>

      {/* Setup Modal */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
          <div
            className="absolute inset-0 bg-black/55"
            onClick={() => setShowSetupModal(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[90dvh] sm:max-h-[90vh] overflow-y-auto rounded-2xl border border-border shadow-2xl bg-modal-surface mx-2 sm:mx-4 p-6 animate-scale-in safe-area-inset-bottom">
            <button
              onClick={() => setShowSetupModal(false)}
              className="absolute top-4 right-4 touch-target p-2 text-muted hover:text-foreground transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            
            <VaultTradingSetup
              vaultAddress={vaultAddress}
              poolManagerLogicAddress={poolManagerLogicAddress}
              factoryAddress={factoryAddress}
              chainId={chainId}
              onComplete={() => {
                setShowSetupModal(false);
                onSetupComplete?.();
              }}
              onSkip={() => setShowSetupModal(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
