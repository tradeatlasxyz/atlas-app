"use client";

import type { ReactNode } from "react";

export function ReturnsCard({
  label,
  value,
  period,
  badge,
}: {
  label: string;
  value?: number;
  period: string;
  badge?: ReactNode;
}) {
  const hasValue = value !== undefined && !Number.isNaN(value);
  const isPositive = hasValue && value >= 0;
  const colorClass = !hasValue ? "text-muted" : isPositive ? "text-green-400" : "text-red-400";
  const sign = isPositive ? "+" : "";
  const displayValue = hasValue ? `${sign}${value.toFixed(2)}%` : "—";

  return (
    <div className="card p-4 space-y-1">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>{label}</span>
        {badge}
      </div>
      <div className={`text-2xl font-semibold ${colorClass}`}>{displayValue}</div>
      <div className="text-xs text-muted">{period}</div>
    </div>
  );
}
