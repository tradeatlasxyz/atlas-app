"use client";

import { useMemo, useRef, useState } from "react";

export type DiscoveryFilters = {
  asset: string;
  timeframe: string;
  strategyType: string;
  status: string;
  curation: string;
  featuredOnly: boolean;
  sort: "latest" | "winrate" | "sharpe";
};

type FilterDef = {
  key: keyof DiscoveryFilters;
  label: string;
  options: { value: string; label: string }[];
};

const FILTER_DEFS: FilterDef[] = [
  {
    key: "asset",
    label: "Asset",
    options: [
      { value: "all", label: "All" },
      { value: "BTC", label: "BTC" },
      { value: "ETH", label: "ETH" },
      { value: "SOL", label: "SOL" },
    ],
  },
  {
    key: "strategyType",
    label: "Strategy",
    options: [
      { value: "all", label: "All" },
      { value: "Multi-Indicator", label: "Multi-Indicator" },
      { value: "RSI Mean Reversion", label: "RSI Mean Reversion" },
      { value: "Trend", label: "Trend" },
      { value: "Hybrid", label: "Hybrid" },
    ],
  },
  {
    key: "timeframe",
    label: "Timeframe",
    options: [
      { value: "all", label: "All" },
      { value: "15m", label: "15m" },
      { value: "1h", label: "1h" },
      { value: "4h", label: "4h" },
      { value: "1d", label: "1D" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "all", label: "All" },
      { value: "preview", label: "Preview" },
      { value: "deployable", label: "Deployable" },
      { value: "deployed", label: "Deployed" },
    ],
  },
  {
    key: "curation",
    label: "Curation",
    options: [
      { value: "all", label: "All" },
      { value: "passed", label: "Passed" },
      { value: "failed", label: "Failed" },
    ],
  },
  {
    key: "sort",
    label: "Browse",
    options: [
      { value: "latest", label: "Latest" },
      { value: "winrate", label: "Win Rate" },
      { value: "sharpe", label: "Sharpe" },
    ],
  },
];

const DEFAULT_FILTERS: DiscoveryFilters = {
  asset: "all",
  timeframe: "all",
  strategyType: "all",
  status: "all",
  curation: "all",
  featuredOnly: false,
  sort: "latest",
};

export function StrategyDiscoveryFilters({
  filters,
  onChange,
}: {
  filters: DiscoveryFilters;
  onChange: (next: DiscoveryFilters) => void;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [isMobileSheetOpen, setMobileSheetOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    for (const [key, value] of Object.entries(filters)) {
      const defaultValue = DEFAULT_FILTERS[key as keyof DiscoveryFilters];
      if (value !== defaultValue) {
        count += 1;
      }
    }
    return count;
  }, [filters]);

  const updateFilter = (key: keyof DiscoveryFilters, value: string | boolean) => {
    onChange({ ...filters, [key]: value } as DiscoveryFilters);
  };

  return (
    <>
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="touch-target min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-3 text-sm font-medium hover:bg-surface-hover active:bg-surface-active transition-colors"
        >
          Filters
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-foreground px-2 py-0.5 text-xs text-background">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <div className="hidden md:flex items-center justify-center gap-2 flex-wrap">
        {FILTER_DEFS.map((def) => (
          <FilterPill
            key={def.key}
            label={def.label}
            options={def.options}
            value={String(filters[def.key])}
            isOpen={openKey === def.key}
            onToggle={() => setOpenKey(openKey === def.key ? null : def.key)}
            onClose={() => setOpenKey(null)}
            onChange={(val) => {
              updateFilter(def.key, val);
              setOpenKey(null);
            }}
          />
        ))}
      </div>

      {isMobileSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            aria-label="Close filters"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Strategy filters"
            className="absolute bottom-0 left-0 right-0 max-h-[90dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 safe-area-inset-bottom"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Filters</h3>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="touch-target min-h-[44px] px-3 py-2 rounded-lg text-sm text-muted hover:text-foreground hover:bg-surface-hover"
              >
                Done
              </button>
            </div>

            <div className="space-y-5">
              {FILTER_DEFS.map((def) => (
                <div key={def.key} className="space-y-2">
                  <p className="text-xs uppercase tracking-wide text-muted">{def.label}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {def.options.map((opt) => {
                      const selected = String(filters[def.key]) === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`touch-target min-h-[44px] rounded-lg border px-3 py-2 text-sm text-left transition-colors active:scale-[0.98] ${
                            selected
                              ? "border-foreground bg-foreground text-background"
                              : "border-border bg-background text-foreground hover:bg-surface-hover active:bg-surface-active"
                          }`}
                          onClick={() => updateFilter(def.key, opt.value)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="space-y-2">
                <p className="text-xs uppercase tracking-wide text-muted">Featured</p>
                <button
                  type="button"
                  onClick={() => updateFilter("featuredOnly", !filters.featuredOnly)}
                  className={`touch-target min-h-[44px] w-full rounded-lg border px-3 py-2 text-sm text-left transition-colors active:scale-[0.98] ${
                    filters.featuredOnly
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-foreground hover:bg-surface-hover active:bg-surface-active"
                  }`}
                >
                  Featured only
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function FilterPill({
  label,
  options,
  value,
  isOpen,
  onToggle,
  onClose,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onChange: (value: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={onToggle}
        className={`touch-target inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 py-2 text-xs font-medium transition-colors active:scale-[0.98] ${
          isOpen
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-background text-foreground hover:border-foreground/40 active:bg-surface-active"
        }`}
      >
        {label}
        <svg
          width="8"
          height="5"
          viewBox="0 0 10 6"
          fill="none"
          className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
        >
          <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={onClose} />
          <div className="absolute top-full left-0 mt-1.5 z-20 min-w-[140px] rounded-lg border border-border bg-background py-1 shadow-lg">
            {options.map((opt) => (
              <button
                key={opt.value}
                onClick={() => onChange(opt.value)}
                className={`touch-target block min-h-[44px] w-full px-3 py-2 text-left text-xs transition-colors active:scale-[0.98] ${
                  value === opt.value
                    ? "bg-foreground font-medium text-background"
                    : "text-foreground hover:bg-surface active:bg-surface-active"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
