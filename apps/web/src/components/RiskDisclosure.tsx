"use client";

import { useState } from "react";

interface RiskDisclosureProps {
  maxLeverage?: string;
  maxDrawdown?: number;
  onAccept?: () => void;
  onAcceptanceChange?: (accepted: boolean) => void;
  showCheckbox?: boolean;
  variant?: "banner" | "card" | "inline";
}

export function RiskDisclosure({
  maxLeverage = "1x",
  maxDrawdown,
  onAccept,
  onAcceptanceChange,
  showCheckbox = false,
  variant = "card",
}: RiskDisclosureProps) {
  const [accepted, setAccepted] = useState(false);

  const handleAccept = () => {
    setAccepted(true);
    onAccept?.();
    onAcceptanceChange?.(true);
  };

  const risks = [
    "Trading involves significant risk of loss",
    "Past performance (live or simulated) does not guarantee future results",
    "Only deposit funds you can afford to lose",
    maxLeverage !== "1x" && `This vault uses up to ${maxLeverage} leverage`,
    maxDrawdown && `Max historical drawdown: ${(maxDrawdown * 100).toFixed(1)}%`,
  ].filter(Boolean);

  if (variant === "inline") {
    return (
      <div className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
        <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
        <span>Past simulated performance is not indicative of future results</span>
      </div>
    );
  }

  if (variant === "banner") {
    return (
      <div className="bg-slate-200/80 dark:bg-slate-700/20 border border-slate-400/40 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-slate-700 dark:text-slate-200 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <div>
            <p className="font-medium text-slate-700 dark:text-slate-200 mb-1">Risk Warning</p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Trading involves risk. Past performance is not indicative of future results. 
              Only invest what you can afford to lose.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card border-slate-400/40 bg-slate-200/70 dark:bg-slate-700/15 p-6">
      <div className="flex items-center gap-2 mb-4">
        <svg className="w-6 h-6 text-slate-700 dark:text-slate-200" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
        <h3 className="font-bold text-slate-700 dark:text-slate-200">Risk Disclosure</h3>
      </div>

      <ul className="space-y-2 mb-6">
        {risks.map((risk, index) => (
          <li key={index} className="flex items-start gap-2 text-sm text-muted">
            <span className="text-slate-700 dark:text-slate-200 mt-1">•</span>
            <span>{risk}</span>
          </li>
        ))}
      </ul>

      {showCheckbox && (
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => {
              const next = e.target.checked;
              setAccepted(next);
              onAcceptanceChange?.(next);
              if (next) onAccept?.();
            }}
            className="mt-1 w-4 h-4 rounded border-border bg-background text-accent focus:ring-accent focus:ring-offset-0"
          />
          <span className="text-sm text-muted group-hover:text-foreground transition-colors">
            I understand and accept these risks
          </span>
        </label>
      )}
    </div>
  );
}
