"use client";

export type PoolTab = "all" | "depositors" | "activity" | "stats";

interface PoolTabsProps {
  activeTab: PoolTab;
  onTabChange: (tab: PoolTab) => void;
  counts?: {
    depositors?: number;
    activity?: number;
  };
}

const tabs: { id: PoolTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "depositors", label: "Deposits" },
  { id: "activity", label: "Activity" },
  { id: "stats", label: "Stats" },
];

export function PoolTabs({ activeTab, onTabChange, counts }: PoolTabsProps) {
  return (
    <div className="border-b border-border">
      <nav className="flex gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = counts?.[tab.id as keyof typeof counts];
          
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`
                touch-target min-h-[44px] px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors
                border-b-2 -mb-px
                ${isActive 
                  ? "border-accent text-foreground" 
                  : "border-transparent text-muted hover:text-foreground hover:border-border"
                }
              `}
            >
              {tab.label}
              {count !== undefined && count > 0 && (
                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-surface-active">
                  {count > 999 ? `${(count / 1000).toFixed(1)}k` : count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
