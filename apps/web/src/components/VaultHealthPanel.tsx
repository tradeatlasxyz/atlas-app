"use client";

import { useEffect, useState } from "react";
import { VaultHealth } from "@/lib/metrics";

export function VaultHealthPanel({ data }: { data: VaultHealth | null | undefined }) {
  const [remaining, setRemaining] = useState<number | null>(
    data?.cooldownRemainingSeconds ?? null
  );

  useEffect(() => {
    setRemaining(data?.cooldownRemainingSeconds ?? null);
  }, [data?.cooldownRemainingSeconds]);

  useEffect(() => {
    if (!data) return;
    if (!data.circuitBreakerTripped || remaining === null || remaining <= 0) return;
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev === null || prev <= 0) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [data, remaining]);

  if (!data) {
    return (
      <div className="rounded-lg border border-border p-4">
        <h4 className="font-semibold mb-2">Vault Health</h4>
        <div className="text-xs text-muted">No health data available</div>
      </div>
    );
  }

  const statusColor =
    data.status === "healthy"
      ? "text-green-400"
      : data.status === "degraded"
        ? "text-amber-400"
        : "text-red-400";

  return (
    <div className="rounded-lg border border-border p-4">
      <h4 className="font-semibold mb-3">Vault Health</h4>
      <div className={`text-sm font-medium ${statusColor}`}>{data.status.toUpperCase()}</div>
      <div className="text-xs text-muted mt-2">
        Failures: {data.consecutiveFailures} / {data.circuitBreakerThreshold}
      </div>
      {data.lastErrorMessage && (
        <div className="text-xs mt-2 rounded bg-surface/70 px-2 py-1">
          Last error: {data.lastErrorMessage}
        </div>
      )}
      {data.circuitBreakerTripped && remaining !== null && (
        <div className="text-xs mt-2 text-amber-300">
          Auto-resume in {remaining}s
        </div>
      )}
    </div>
  );
}
