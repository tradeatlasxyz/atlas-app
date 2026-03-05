"use client";

interface AIScoreBreakdown {
  backtestRobustness: number;
  outOfSample: number;
  parameterStability: number;
  regimeDiversity: number;
}

interface AIScoreDetailProps {
  score: number;
  breakdown: AIScoreBreakdown;
  showExplanation?: boolean;
}

function getScoreColor(score: number): string {
  if (score >= 80) return "text-green-400";
  if (score >= 60) return "text-yellow-400";
  if (score >= 40) return "text-orange-400";
  return "text-red-400";
}

function getBarColor(score: number): string {
  if (score >= 80) return "bg-green-400";
  if (score >= 60) return "bg-yellow-400";
  if (score >= 40) return "bg-orange-400";
  return "bg-red-400";
}

const SCORE_LABELS: Record<keyof AIScoreBreakdown, { label: string; description: string }> = {
  backtestRobustness: {
    label: "Backtest Robustness",
    description: "Consistency across different time periods",
  },
  outOfSample: {
    label: "Out-of-Sample",
    description: "Performance on unseen data",
  },
  parameterStability: {
    label: "Parameter Stability",
    description: "Sensitivity to parameter changes",
  },
  regimeDiversity: {
    label: "Regime Diversity",
    description: "Performance across market conditions",
  },
};

export function AIScoreDetail({ score, breakdown, showExplanation = true }: AIScoreDetailProps) {
  const percentile = score >= 90 ? "top 1%" : score >= 80 ? "top 5%" : score >= 70 ? "top 10%" : score >= 60 ? "top 25%" : "below average";

  return (
    <div className="card p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-accent/20 flex items-center justify-center">
            <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15.3M14.25 3.104c.251.023.501.05.75.082M19.8 15.3l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23.693L5 14.5m14.8.8l1.402 1.402c1.232 1.232.65 3.318-1.067 3.611A48.309 48.309 0 0112 21c-2.773 0-5.491-.235-8.135-.687-1.718-.293-2.3-2.379-1.067-3.61L5 14.5"
              />
            </svg>
          </div>
          <div>
            <h3 className="font-bold">AI Confidence Score</h3>
            <p className="text-sm text-muted">Strategy quality assessment</p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-4xl font-bold ${getScoreColor(score)}`}>{score}</p>
          <p className="text-sm text-muted">/100</p>
        </div>
      </div>

      {/* Overall Progress Bar */}
      <div className="mb-6">
        <div className="h-3 bg-border rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${getBarColor(score)}`}
            style={{ width: `${score}%` }}
          />
        </div>
        <p className="text-sm text-muted mt-2 text-center">
          This strategy scored in the <span className={`font-medium ${getScoreColor(score)}`}>{percentile}</span> of all tested variations.
        </p>
      </div>

      {/* Breakdown */}
      <div className="space-y-4">
        {(Object.entries(breakdown) as [keyof AIScoreBreakdown, number][]).map(([key, value]) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-muted">{SCORE_LABELS[key].label}</span>
              <span className={`font-semibold ${getScoreColor(value)}`}>{value}/100</span>
            </div>
            <div className="h-2 bg-border rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${getBarColor(value)}`}
                style={{ width: `${value}%` }}
              />
            </div>
            {showExplanation && (
              <p className="text-xs text-muted mt-1">{SCORE_LABELS[key].description}</p>
            )}
          </div>
        ))}
      </div>

      {/* Explanation */}
      {showExplanation && (
        <div className="mt-6 pt-6 border-t border-border">
          <h4 className="font-medium mb-2 text-sm">What does this score mean?</h4>
          <p className="text-sm text-muted">
            The AI Confidence Score is a composite metric (0-100) that reflects the strategy&apos;s 
            robustness across multiple dimensions. Higher scores indicate strategies that are 
            more likely to perform consistently in live trading.
          </p>
        </div>
      )}
    </div>
  );
}
