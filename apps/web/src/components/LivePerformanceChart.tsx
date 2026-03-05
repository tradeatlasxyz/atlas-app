"use client";

import { useMemo, useState, useCallback } from "react";
import { XAxis, YAxis, Tooltip, Area, ComposedChart, Line, ReferenceDot } from "recharts";
import { LiveBadge } from "./LiveBadge";
import { DebouncedResponsiveContainer } from "./charts/DebouncedResponsiveContainer";

interface DataPoint {
  date: string;
  value: number;
  timestamp?: number;
}

type Timeframe = "1D" | "1W" | "1M" | "3M" | "6M" | "ALL";

interface LivePerformanceChartProps {
  data: DataPoint[];
  height?: number;
  launchDate?: string;
  showBenchmark?: boolean;
  benchmarkData?: DataPoint[];
}

const TIMEFRAMES: Timeframe[] = ["1D", "1W", "1M", "3M", "6M", "ALL"];

function filterByTimeframe(data: DataPoint[], timeframe: Timeframe): DataPoint[] {
  if (timeframe === "ALL" || data.length === 0) return data;

  const now = new Date();
  let cutoffDate: Date;

  switch (timeframe) {
    case "1D":
      cutoffDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      break;
    case "1W":
      cutoffDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "1M":
      cutoffDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case "3M":
      cutoffDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    case "6M":
      cutoffDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      break;
    default:
      return data;
  }

  return data.filter((entry) => {
    if (entry.timestamp) {
      return entry.timestamp >= cutoffDate.getTime();
    }
    const parsed = new Date(entry.date);
    return !isNaN(parsed.getTime()) && parsed >= cutoffDate;
  });
}

function formatDateForTimeframe(dateStr: string, timestamp: number | undefined, timeframe: Timeframe): string {
  const date = timestamp ? new Date(timestamp) : new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;

  switch (timeframe) {
    case "1D":
      return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    case "1W":
      return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    default:
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
}

function formatFullTimestamp(dateStr: string, timestamp: number | undefined): string {
  const date = timestamp ? new Date(timestamp) : new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LivePerformanceChart({
  data,
  height = 280,
  launchDate = "Jan 1, 2026",
  showBenchmark = false,
  benchmarkData,
}: LivePerformanceChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>("ALL");
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  const filteredData = useMemo(() => filterByTimeframe(data, timeframe), [data, timeframe]);
  const filteredBenchmark = useMemo(
    () => (benchmarkData ? filterByTimeframe(benchmarkData, timeframe) : undefined),
    [benchmarkData, timeframe],
  );

  const chartData = useMemo(
    () =>
      filteredData.map((entry, index) => ({
        date: entry.date,
        timestamp: entry.timestamp,
        value: entry.value,
        displayDate: formatDateForTimeframe(entry.date, entry.timestamp, timeframe),
        benchmark: filteredBenchmark?.[index]?.value,
      })),
    [filteredData, filteredBenchmark, timeframe],
  );

  const activePoint =
    activePointIndex !== null && chartData[activePointIndex]
      ? chartData[activePointIndex]
      : chartData.length > 0
        ? chartData[chartData.length - 1]
        : null;

  // Calculate period return
  const periodReturn = useMemo(() => {
    if (chartData.length < 2) return null;
    const first = chartData[0].value;
    const last = chartData[chartData.length - 1].value;
    if (first <= 0) return null;
    return ((last - first) / first) * 100;
  }, [chartData]);

  const formatValue = useCallback((value: number) => `$${value.toFixed(4)}`, []);

  const getActiveTooltipIndex = (state: { activeTooltipIndex?: unknown } | null) => {
    const indexCandidate = state?.activeTooltipIndex;
    if (typeof indexCandidate === "number") return indexCandidate;
    if (indexCandidate && typeof indexCandidate === "object" && "index" in indexCandidate) {
      return (indexCandidate as { index?: number }).index;
    }
    return undefined;
  };

  const handleMouseMove = useCallback(
    (state: { activeTooltipIndex?: unknown } | null) => {
      const index = getActiveTooltipIndex(state);
      if (typeof index === "number") {
        setActivePointIndex(index);
      }
    },
    [],
  );

  // Y-axis domain with padding
  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 1];
    const values = chartData.map((d) => d.value).filter((v) => Number.isFinite(v));
    if (values.length === 0) return [0, 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min) * 0.08 || 0.001;
    return [min - padding, max + padding];
  }, [chartData]);

  const lastUpdated = useMemo(() => {
    if (data.length === 0) return null;
    const last = data[data.length - 1];
    const date = last.timestamp ? new Date(last.timestamp) : new Date(last.date);
    if (isNaN(date.getTime())) return null;
    return date;
  }, [data]);

  return (
    <div className="border border-border rounded-xl overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-border">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <LiveBadge size="md" />
            <div>
              <h3 className="font-semibold text-sm">
                Performance
                {lastUpdated && (
                  <span className="text-foreground/40 font-normal ml-1.5">
                    (as of {lastUpdated.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })})
                  </span>
                )}
              </h3>
            </div>
          </div>
          {/* Timeframe selector */}
          <div className="flex items-center gap-1 border border-border rounded-lg p-0.5">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${timeframe === tf
                  ? "bg-foreground text-background"
                  : "text-foreground/50 hover:text-foreground hover:bg-surface-hover"
                  }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active value display */}
      <div className="px-4 pt-3 pb-1 flex items-baseline gap-3">
        <span className="text-2xl font-display font-semibold tabular-nums tracking-tight">
          {activePoint ? formatValue(activePoint.value) : "—"}
        </span>
        {periodReturn !== null && (
          <span
            className={`text-sm font-semibold tabular-nums ${periodReturn >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
              }`}
          >
            {periodReturn >= 0 ? "+" : ""}
            {periodReturn.toFixed(2)}%
          </span>
        )}
        {activePoint && (
          <span className="text-xs text-foreground/40 ml-auto tabular-nums">
            {formatFullTimestamp(activePoint.date, activePoint.timestamp)}
          </span>
        )}
      </div>

      {/* Chart */}
      <div className="px-2 pb-1 flex-1 min-h-0 flex flex-col">
        {filteredData.length === 0 ? (
          <div className="flex-1 min-h-[200px] flex items-center justify-center text-foreground/40 text-sm">
            {data.length === 0
              ? "No live performance data yet. Vault just launched."
              : `No data available for ${timeframe} timeframe.`}
          </div>
        ) : (
          <DebouncedResponsiveContainer height={height}>
            <ComposedChart
              data={chartData}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              onMouseMove={handleMouseMove}
              onTouchStart={handleMouseMove}
              onTouchMove={handleMouseMove}
              onMouseLeave={() => setActivePointIndex(null)}
              onClick={handleMouseMove}
            >
              <defs>
                <linearGradient id="liveGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="displayDate"
                stroke="currentColor"
                strokeOpacity={0.15}
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--foreground)", opacity: 0.4 }}
                interval="preserveStartEnd"
                minTickGap={40}
              />
              <YAxis
                stroke="currentColor"
                strokeOpacity={0.15}
                fontSize={10}
                tickFormatter={(value) => `$${Number(value).toFixed(3)}`}
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--foreground)", opacity: 0.4 }}
                width={58}
                domain={yDomain}
              />
              <Tooltip
                cursor={{ stroke: "var(--foreground)", strokeOpacity: 0.12, strokeWidth: 1 }}
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const entry = payload[0].payload;
                    const ts = formatFullTimestamp(entry.date, entry.timestamp);
                    const val = entry.value;
                    const changeFromFirst =
                      chartData.length > 0 && chartData[0].value > 0
                        ? ((val - chartData[0].value) / chartData[0].value) * 100
                        : null;
                    return (
                      <div className="bg-foreground text-background rounded-lg px-3 py-2.5 text-xs shadow-xl min-w-[180px]">
                        <div className="text-background/60 mb-1.5 tabular-nums">{ts}</div>
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="font-semibold text-sm tabular-nums">${val.toFixed(4)}</span>
                          {changeFromFirst !== null && (
                            <span
                              className={`font-semibold tabular-nums ${changeFromFirst >= 0 ? "text-green-400" : "text-red-400"
                                }`}
                            >
                              {changeFromFirst >= 0 ? "+" : ""}
                              {changeFromFirst.toFixed(2)}%
                            </span>
                          )}
                        </div>
                        {showBenchmark && entry.benchmark != null && (
                          <div className="text-background/50 mt-1 tabular-nums">
                            Benchmark: ${Number(entry.benchmark).toFixed(4)}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#22c55e"
                strokeWidth={2}
                fill="url(#liveGradient)"
                dot={false}
                activeDot={{
                  r: 4,
                  stroke: "#22c55e",
                  strokeWidth: 2,
                  fill: "var(--background)",
                }}
              />
              {showBenchmark && filteredBenchmark && (
                <Line
                  type="monotone"
                  dataKey="benchmark"
                  stroke="#6b7280"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  dot={false}
                />
              )}
              {/* Highlight last data point */}
              {chartData.length > 0 && activePointIndex === null && (
                <ReferenceDot
                  x={chartData[chartData.length - 1].displayDate}
                  y={chartData[chartData.length - 1].value}
                  r={4}
                  fill="#22c55e"
                  stroke="var(--background)"
                  strokeWidth={2}
                />
              )}
            </ComposedChart>
          </DebouncedResponsiveContainer>
        )}
      </div>

      {/* Footer disclaimer */}
      <div className="px-4 pb-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-foreground/40">
        <p>
          Live performance reflects actual trading results since vault launch ({launchDate}).
        </p>
        <p className="tabular-nums">
          {data.length > 0 ? `${data.length} data points` : ""}
          {lastUpdated && ` · Updated ${lastUpdated.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`}
        </p>
      </div>
    </div>
  );
}
