"use client";

import { useState } from "react";
import type { StrategyParams } from "@/lib/strategy-api";

interface StrategyGeneratorProps {
  onGenerate: (params: StrategyParams) => void;
  isLoading: boolean;
}

const ASSETS = [
  { value: "BTC", label: "Bitcoin (BTC)", icon: "₿" },
  { value: "ETH", label: "Ethereum (ETH)", icon: "Ξ" },
  { value: "SOL", label: "Solana (SOL)", icon: "◎" },
  { value: "MULTI", label: "Multi-Asset", icon: "⚡" },
] as const;

const TIMEFRAMES = [
  { value: "15m", label: "15 Minutes" },
  { value: "1H", label: "1 Hour" },
  { value: "4H", label: "4 Hours" },
  { value: "1D", label: "1 Day" },
  { value: "1W", label: "1 Week" },
] as const;

const RISK_PROFILES = [
  { value: "conservative", label: "Conservative", description: "Lower risk, steadier returns", color: "text-green-400" },
  { value: "moderate", label: "Moderate", description: "Balanced risk/reward", color: "text-blue-400" },
  { value: "aggressive", label: "Aggressive", description: "Higher risk, higher potential", color: "text-orange-400" },
  { value: "degen", label: "Degen", description: "Maximum risk, experimental", color: "text-red-400" },
] as const;

export function StrategyGenerator({ onGenerate, isLoading }: StrategyGeneratorProps) {
  const [asset, setAsset] = useState<StrategyParams["asset"]>("BTC");
  const [timeframe, setTimeframe] = useState<StrategyParams["timeframe"]>("4H");
  const [risk, setRisk] = useState<StrategyParams["risk"]>("moderate");

  const handleGenerate = () => {
    onGenerate({ asset, timeframe, risk });
  };

  return (
    <div className="card p-6 md:p-8">
      <h2 className="text-xl font-display font-medium tracking-tight mb-6">Configure Strategy</h2>

      {/* Asset Selection */}
      <div className="mb-6">
        <label className="block text-sm text-muted mb-3">Asset</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {ASSETS.map((item) => (
            <button
              key={item.value}
              onClick={() => setAsset(item.value)}
              className={`p-4 rounded-lg border transition-all ${
                asset === item.value
                  ? "border-accent bg-accent/10"
                  : "border-border hover:border-accent/50"
              }`}
            >
              <span className="text-2xl mb-2 block">{item.icon}</span>
              <span className="text-sm font-medium">{item.value}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Timeframe Selection */}
      <div className="mb-6">
        <label className="block text-sm text-muted mb-3">Timeframe</label>
        <div className="flex flex-wrap gap-2">
          {TIMEFRAMES.map((item) => (
            <button
              key={item.value}
              onClick={() => setTimeframe(item.value)}
              className={`px-4 py-2 rounded-lg border transition-all ${
                timeframe === item.value
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border hover:border-accent/50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Risk Profile Selection */}
      <div className="mb-8">
        <label className="block text-sm text-muted mb-3">Risk Profile</label>
        <div className="grid grid-cols-2 gap-3">
          {RISK_PROFILES.map((item) => (
            <button
              key={item.value}
              onClick={() => setRisk(item.value)}
              className={`p-4 rounded-lg border text-left transition-all ${
                risk === item.value
                  ? "border-accent bg-accent/10"
                  : "border-border hover:border-accent/50"
              }`}
            >
              <span className={`font-semibold ${item.color}`}>{item.label}</span>
              <p className="text-xs text-muted mt-1">{item.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Generate Button */}
      <button
        onClick={handleGenerate}
        disabled={isLoading}
        className="w-full btn-primary py-4 rounded-xl font-semibold text-lg flex items-center justify-center gap-3"
      >
        {isLoading ? (
          <>
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Generating Strategy...</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5" />
            </svg>
            <span>Generate Strategy</span>
          </>
        )}
      </button>

      {isLoading && (
        <p className="text-sm text-muted text-center mt-4 animate-pulse">
          Testing thousands of variations...
        </p>
      )}
    </div>
  );
}
