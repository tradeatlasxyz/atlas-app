"use client";

import { StakingStats as StakingStatsType } from "@/hooks/useStakingContract";

interface StakingStatsProps {
  stats: StakingStatsType | null;
  isLoading: boolean;
}

export function StakingStats({ stats, isLoading }: StakingStatsProps) {
  const formatNumber = (value: string, decimals: number = 2) => {
    const num = parseFloat(value);
    if (isNaN(num)) return "0";
    return num.toLocaleString(undefined, { maximumFractionDigits: decimals });
  };

  const formatDuration = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    if (days > 0) return `${days}d ${hours}h`;
    return `${hours}h`;
  };

  const statCards = [
    {
      label: "Total Staked",
      value: stats ? `${formatNumber(stats.totalStaked)} ATLAS` : "—",
      subtext: "Across all stakers",
    },
    {
      label: "Estimated APY",
      value: stats ? `${formatNumber(stats.estimatedApy)}%` : "—",
      subtext: "Based on current reward rate",
      highlight: true,
    },
    {
      label: "Lock Period",
      value: stats ? formatDuration(stats.lockDuration) : "—",
      subtext: "Before withdrawal allowed",
    },
    {
      label: "Reward Period",
      value: stats ? formatDuration(stats.rewardsDuration) : "—",
      subtext: "Distribution cycle",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {statCards.map((card, index) => (
        <div
          key={index}
          className={`rounded-xl p-4 ${
            card.highlight
              ? "bg-gradient-to-br from-accent/15 to-accent/5 border border-accent/30"
              : "card border border-border"
          }`}
        >
          <p className="text-xs text-muted uppercase tracking-wider mb-1">
            {card.label}
          </p>
          {isLoading ? (
            <div className="h-8 bg-background-secondary rounded animate-pulse" />
          ) : (
            <p
              className={`text-2xl font-bold ${
                card.highlight ? "text-accent" : "text-foreground"
              }`}
            >
              {card.value}
            </p>
          )}
          <p className="text-xs text-muted/70 mt-1">{card.subtext}</p>
        </div>
      ))}
    </div>
  );
}
