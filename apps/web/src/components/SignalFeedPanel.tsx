"use client";

import { StrategySignal } from "@/lib/metrics";

const fmtPct = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
};

export function SignalFeedPanel({
  items,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: {
  items: StrategySignal[];
  hasMore: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-border p-4">
        <h4 className="font-semibold mb-2">Signal Feed</h4>
        <div className="text-xs text-muted">No signal logs yet</div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border p-4">
      <h4 className="font-semibold mb-3">Signal Feed</h4>
      <div className="space-y-2">
        {items.slice(0, 8).map((signal) => (
          <div key={signal.id} className="rounded-md bg-surface/70 px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{signal.asset}</span>
              <span className="text-muted">{signal.directionLabel}</span>
            </div>
            <div className="text-muted mt-1">
              Confidence {fmtPct(signal.confidence)} • Size {fmtPct(signal.sizePct)}
            </div>
            {signal.reason && <div className="mt-1">{signal.reason}</div>}
          </div>
        ))}
      </div>
      {hasMore && onLoadMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={Boolean(isLoadingMore)}
          className="mt-3 text-xs px-3 py-1.5 rounded bg-surface hover:bg-surface/80 disabled:opacity-50"
        >
          {isLoadingMore ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
}
