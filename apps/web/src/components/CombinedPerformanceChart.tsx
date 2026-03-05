"use client";

import { useMemo, useState } from "react";
import { XAxis, YAxis, Tooltip, Area, ComposedChart, ReferenceLine } from "recharts";
import { LiveBadge } from "./LiveBadge";
import { SimulatedBadge } from "./SimulatedBadge";
import { DebouncedResponsiveContainer } from "./charts/DebouncedResponsiveContainer";

interface DataPoint {
  date: string;
  value: number;
  timestamp?: number;
}

interface CombinedPerformanceChartProps {
  backtestData: DataPoint[];
  liveData: DataPoint[];
  launchDate: string;
  height?: number;
}

export function CombinedPerformanceChart({
  backtestData,
  liveData,
  launchDate,
  height = 300,
}: CombinedPerformanceChartProps) {
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);

  // Combine backtest and live data with a marker for the transition
  const chartData = useMemo(() => {
    const combined: Array<{
      date: string;
      backtest?: number;
      live?: number;
      isLaunch?: boolean;
    }> = [];

    // Add backtest data
    backtestData.forEach((d) => {
      combined.push({
        date: d.date,
        backtest: d.value,
      });
    });

    // Add launch marker point (last backtest value connects to first live value)
    if (backtestData.length > 0 && liveData.length > 0) {
      const lastBacktest = backtestData[backtestData.length - 1];
      combined.push({
        date: launchDate,
        backtest: lastBacktest.value,
        live: liveData[0].value,
        isLaunch: true,
      });
    }

    // Add live data
    liveData.forEach((d) => {
      combined.push({
        date: d.date,
        live: d.value,
      });
    });

    return combined;
  }, [backtestData, liveData, launchDate]);

  // Find launch index for ReferenceLine
  const launchIndex = useMemo(() => {
    return chartData.findIndex((d) => d.isLaunch);
  }, [chartData]);

  const formatValue = (value: number) => `$${value.toFixed(2)}`;
  const activePoint =
    activePointIndex !== null && chartData[activePointIndex]
      ? chartData[activePointIndex]
      : chartData[chartData.length - 1];

  const getActiveTooltipIndex = (state: { activeTooltipIndex?: unknown } | null) => {
    const indexCandidate = state?.activeTooltipIndex;
    if (typeof indexCandidate === "number") return indexCandidate;
    if (indexCandidate && typeof indexCandidate === "object" && "index" in indexCandidate) {
      return (indexCandidate as { index?: number }).index;
    }
    return undefined;
  };

  const setActivePointFromState = (state: { activeTooltipIndex?: unknown } | null) => {
    const index = getActiveTooltipIndex(state);
    if (typeof index === "number") {
      setActivePointIndex(index);
    }
  };

  return (
    <div className="card overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-border bg-gradient-to-r from-yellow-500/5 to-green-500/5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <SimulatedBadge size="sm" label="BACKTEST" />
            <span className="text-muted">→</span>
            <LiveBadge size="sm" />
            <h3 className="font-semibold">Combined Performance View</h3>
          </div>
          <span className="text-sm text-muted">Launch: {launchDate}</span>
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 pt-4 flex items-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-yellow-500" style={{ borderStyle: "dashed", borderWidth: "1px 0 0 0", borderColor: "#f59e0b" }} />
          <span className="text-muted">Backtest (Simulated)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-green-500" />
          <span className="text-muted">Live Performance</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-0.5 h-4 bg-muted" />
          <span className="text-muted">Vault Launch</span>
        </div>
      </div>

      {/* Chart */}
      <div className="p-4">
        {activePoint && (
          <div className="mb-2 text-sm font-medium">
            Current:{" "}
            {activePoint.live !== undefined
              ? formatValue(activePoint.live)
              : activePoint.backtest !== undefined
                ? formatValue(activePoint.backtest)
                : "—"}
          </div>
        )}
        {chartData.length === 0 ? (
          <div className="h-[250px] flex items-center justify-center text-muted text-sm">
            No performance data available.
          </div>
        ) : (
          <DebouncedResponsiveContainer height={height}>
            <ComposedChart
              data={chartData}
              onMouseMove={(state) => {
                {
                  const index = getActiveTooltipIndex(state);
                  if (typeof index === "number") {
                    setActivePointIndex(index);
                  }
                }
              }}
              onTouchStart={setActivePointFromState}
              onTouchMove={setActivePointFromState}
              onMouseLeave={() => setActivePointIndex(null)}
              onClick={(state) => {
                {
                  const index = getActiveTooltipIndex(state);
                  if (typeof index === "number") {
                    setActivePointIndex(index);
                  }
                }
              }}
            >
              <defs>
                <linearGradient id="backtestGradientCombined" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="liveGradientCombined" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis 
                dataKey="date" 
                stroke="#888" 
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#888"
                fontSize={11}
                tickFormatter={(value) => `$${value.toFixed(2)}`}
                tickLine={false}
                axisLine={false}
                width={60}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-zinc-900 border border-zinc-700 rounded-lg p-3 text-sm shadow-xl">
                        <div className="font-semibold text-white mb-1">{data.date}</div>
                        {data.isLaunch && (
                          <div className="text-white/70 text-xs mb-2 pb-2 border-b border-zinc-700">
                            🚀 Vault Launch
                          </div>
                        )}
                        {data.backtest !== undefined && (
                          <div className="text-yellow-400">
                            Backtest: {formatValue(data.backtest)}
                          </div>
                        )}
                        {data.live !== undefined && (
                          <div className="text-green-400">
                            Live: {formatValue(data.live)}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              
              {/* Backtest area (dashed) */}
              <Area
                type="monotone"
                dataKey="backtest"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="6 3"
                fill="url(#backtestGradientCombined)"
                connectNulls={false}
              />
              
              {/* Live area (solid) */}
              <Area
                type="monotone"
                dataKey="live"
                stroke="#22c55e"
                strokeWidth={2}
                fill="url(#liveGradientCombined)"
                connectNulls={false}
              />

              {/* Launch marker vertical line */}
              {launchIndex >= 0 && (
                <ReferenceLine
                  x={chartData[launchIndex]?.date}
                  stroke="rgba(255,255,255,0.5)"
                  strokeDasharray="4 4"
                  label={{
                    value: "🚀 Launch",
                    position: "top",
                    fill: "rgba(255,255,255,0.7)",
                    fontSize: 10,
                  }}
                />
              )}
            </ComposedChart>
          </DebouncedResponsiveContainer>
        )}
      </div>

      {/* Footer Warning */}
      <div className="px-4 pb-4 flex items-start gap-2">
        <svg className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
            clipRule="evenodd"
          />
        </svg>
        <p className="text-xs text-muted">
          <span className="text-yellow-400 font-medium">Backtest data is simulated.</span>{" "}
          The dashed yellow line shows historical simulation; the solid green line shows actual performance since launch.
        </p>
      </div>
    </div>
  );
}
