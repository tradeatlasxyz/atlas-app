"use client";

import { useMemo, useState } from "react";
import type { StrategyResult } from "@/lib/strategy-api";
import { checkCurationThresholds } from "@/lib/strategy-api";
import { StrategyTradeList } from "@/components/StrategyTradeList";
import { getSafeReportUrl } from "@/lib/report-url";
import { useToast } from "@/components/toast";
import { CreateVaultModal } from "@/components/CreateVaultModal";
import {
  generateVaultInitialData,
  getRecommendedNetworkForAsset,
  getVaultForStrategy,
} from "@/lib/vault-helpers";
import { DEFAULT_CHAIN_ID } from "@/config/networks";

interface StrategyResultsProps {
  result: StrategyResult;
  onGenerateAnother: () => void;
}

export function StrategyResults({ result, onGenerateAnother }: StrategyResultsProps) {
  const curation = useMemo(
    () => checkCurationThresholds(result.metrics),
    [result]
  );
  
  const { Toast, push } = useToast();
  
  // Create vault modal state
  const [isCreateVaultOpen, setIsCreateVaultOpen] = useState(false);
  const [selectedNetwork, setSelectedNetwork] = useState(() => 
    getRecommendedNetworkForAsset(result.params.asset)
  );
  
  // Check if strategy already has a deployed vault
  const existingVaultAddress = useMemo(
    () => getVaultForStrategy(result.id),
    [result.id]
  );

  const handleShare = async () => {
    try {
      const shareUrl = `${window.location.origin}/lab?share=${result.id}`;
      
      // Store strategy in localStorage
      const storageKey = `strategy-share-${result.id}`;
      localStorage.setItem(storageKey, JSON.stringify(result));
      
      // Copy to clipboard
      await navigator.clipboard.writeText(shareUrl);
      push("Share link copied to clipboard!", "success");
    } catch (err) {
      // Fallback if clipboard API fails
      push("Failed to copy share link. Please copy the URL manually.", "error");
      console.error("Failed to share strategy:", err);
    }
  };

  // Open the Create Vault modal with pre-filled data from the strategy
  const handleOpenDeployModal = () => {
    // Use the recommended network for this asset
    const recommendedNetwork = getRecommendedNetworkForAsset(result.params.asset);
    setSelectedNetwork(recommendedNetwork);
    setIsCreateVaultOpen(true);
  };

  // Handle successful vault creation
  const handleVaultCreated = (vaultAddress: string, strategyId?: string) => {
    push(`Vault created successfully! Redirecting...`, "success");
    // Modal will handle redirect, no additional action needed here
  };

  // Simple SVG line chart
  const chartPath = useMemo(() => {
    const { equityCurve } = result;
    if (equityCurve.length < 2) return "";

    const values = equityCurve.map((p) => p.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || 1;

    const width = 100;
    const height = 100;

    const points = equityCurve.map((point, i) => {
      const x = (i / (equityCurve.length - 1)) * width;
      const y = height - ((point.value - minVal) / range) * height;
      return `${x},${y}`;
    });

    return `M ${points.join(" L ")}`;
  }, [result]);

  const isPositive = result.metrics.totalReturn > 0;

  const safeReportUrl = useMemo(
    () => getSafeReportUrl(result.reportUrl),
    [result.reportUrl]
  );

  return (
    <>
      {Toast}
      <div className="card p-6 md:p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h2 className="text-xl font-display font-medium tracking-tight">Strategy Results</h2>
            {curation.passed ? (
              <span className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">
                Passed Curation
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-xs font-medium">
                Below Threshold
              </span>
            )}
          </div>
          <p className="text-sm text-muted">
            Generation #{result.generationNumber.toLocaleString()}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">Asset</p>
          <p className="font-semibold">{result.params.asset} / {result.params.timeframe}</p>
        </div>
      </div>

      {/* Equity Curve */}
      <div className="bg-background-secondary rounded-xl p-4 mb-6">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted">Equity Curve (Backtest)</span>
          <span className={`font-bold ${isPositive ? "text-green-400" : "text-red-400"}`}>
            {isPositive ? "+" : ""}{(result.metrics.totalReturn * 100).toFixed(1)}%
          </span>
        </div>
        <div className="h-40 relative">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            {/* Grid lines */}
            <line x1="0" y1="25" x2="100" y2="25" stroke="currentColor" strokeOpacity="0.1" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeOpacity="0.1" />
            <line x1="0" y1="75" x2="100" y2="75" stroke="currentColor" strokeOpacity="0.1" />
            
            {/* Equity curve */}
            <path
              d={chartPath}
              fill="none"
              stroke={isPositive ? "#4ade80" : "#f87171"}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Sharpe Ratio</p>
          <p className={`text-2xl font-bold ${result.metrics.sharpe >= 1.5 ? "text-green-400" : ""}`}>
            {result.metrics.sharpe.toFixed(2)}
          </p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Max Drawdown</p>
          <p className={`text-2xl font-bold ${result.metrics.maxDrawdown >= -0.2 ? "text-green-400" : "text-red-400"}`}>
            {(result.metrics.maxDrawdown * 100).toFixed(1)}%
          </p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Win Rate</p>
          <p className={`text-2xl font-bold ${result.metrics.winRate >= 0.55 ? "text-green-400" : ""}`}>
            {(result.metrics.winRate * 100).toFixed(1)}%
          </p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Total Trades</p>
          <p className="text-2xl font-bold">{result.metrics.tradeCount}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Avg Duration</p>
          <p className="text-2xl font-bold">{result.metrics.avgTradeDuration}</p>
        </div>
        <div className="bg-background-secondary rounded-lg p-4">
          <p className="text-sm text-muted mb-1">Risk Profile</p>
          <p className="text-2xl font-bold capitalize">{result.params.risk}</p>
        </div>
      </div>

      {/* Strategy Description */}
      <div className="bg-accent/10 rounded-lg p-4 mb-6">
        <p className="text-sm font-medium mb-1">Strategy Description</p>
        <p className="text-muted">{result.description}</p>
      </div>

      {/* Curation Checks */}
      <div className="mb-6">
        <p className="text-sm font-medium mb-3">Curation Thresholds</p>
        <div className="space-y-2">
          {curation.checks.map((check) => (
            <div
              key={check.name}
              className="flex items-center justify-between py-2 border-b border-border last:border-0"
            >
              <div className="flex items-center gap-2">
                {check.passed ? (
                  <svg className="w-5 h-5 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                )}
                <span className="text-muted">{check.name}</span>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className={check.passed ? "text-green-400" : "text-red-400"}>
                  {check.value}
                </span>
                <span className="text-muted">({check.threshold})</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {safeReportUrl && (
        <div className="mb-6">
          <a
            href={safeReportUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold"
          >
            View Full Report
          </a>
        </div>
      )}

      {result.trades && result.trades.length > 0 && (
        <div className="mb-6">
          <StrategyTradeList trades={result.trades} />
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        {curation.passed ? (
          existingVaultAddress ? (
            <a
              href={`/pool/${existingVaultAddress}?network=${selectedNetwork}`}
              className="flex-1 btn-primary py-3 rounded-lg font-semibold text-center"
            >
              View Deployed Vault
            </a>
          ) : (
            <button
              onClick={handleOpenDeployModal}
              className="flex-1 btn-primary py-3 rounded-lg font-semibold"
            >
              Deploy to Vault
            </button>
          )
        ) : (
          <button className="flex-1 btn-ghost py-3 rounded-lg font-semibold opacity-50 cursor-not-allowed" disabled>
            Deploy (Threshold Not Met)
          </button>
        )}
        <button
          onClick={onGenerateAnother}
          className="flex-1 btn-ghost py-3 rounded-lg font-semibold"
        >
          Generate Another
        </button>
        <button
          onClick={handleShare}
          className="flex-1 btn-ghost py-3 rounded-lg font-semibold"
        >
          Share Results
        </button>
      </div>

      {/* Warning */}
      <p className="text-xs text-muted mt-6 text-center">
        ⚠️ Backtest results are simulated. Past performance does not guarantee future results.
      </p>
    </div>

    {/* Create Vault Modal */}
    <CreateVaultModal
      isOpen={isCreateVaultOpen}
      onClose={() => setIsCreateVaultOpen(false)}
      selectedNetwork={selectedNetwork}
      initialData={generateVaultInitialData(result, selectedNetwork)}
      onVaultCreated={handleVaultCreated}
    />
    </>
  );
}
