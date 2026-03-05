"use client";

import { useState } from "react";
import { XAxis, YAxis, Tooltip, Area, ComposedChart } from "recharts";
import { SimulatedBadge } from "./SimulatedBadge";
import { DebouncedResponsiveContainer } from "./charts/DebouncedResponsiveContainer";

interface DataPoint {
  date: string;
  value: number;
  timestamp?: number;
}

interface BacktestPerformanceChartProps {
  data: DataPoint[];
  height?: number;
  period?: string;
}

export function BacktestPerformanceChart({
  data,
  height = 250,
  period = "2 years of historical simulation",
}: BacktestPerformanceChartProps) {
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const chartData = data.map((d) => ({
    date: d.date,
    value: d.value,
  }));

  const formatValue = (value: number) => `$${value.toFixed(2)}`;
  const activePoint =
    activePointIndex !== null && chartData[activePointIndex]
      ? chartData[activePointIndex]
      : chartData[chartData.length - 1];

  const setActivePointFromState = (state: { activeTooltipIndex?: unknown } | null) => {
    const indexCandidate = state?.activeTooltipIndex;
    const tooltipIndex =
      typeof indexCandidate === "number"
        ? indexCandidate
        : indexCandidate && typeof indexCandidate === "object" && "index" in indexCandidate
          ? (indexCandidate as { index?: number }).index
          : undefined;

    if (typeof tooltipIndex === "number") {
      setActivePointIndex(tooltipIndex);
    }
  };

  const getActiveTooltipIndex = (state: { activeTooltipIndex?: unknown } | null) => {
    const indexCandidate = state?.activeTooltipIndex;
    if (typeof indexCandidate === "number") return indexCandidate;
    if (indexCandidate && typeof indexCandidate === "object" && "index" in indexCandidate) {
      return (indexCandidate as { index?: number }).index;
    }
    return undefined;
  };

  return (
    <div className="card overflow-hidden border-yellow-500/20">
      {/* Header */}
      <div className="p-4 border-b border-yellow-500/20 bg-yellow-500/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SimulatedBadge size="md" label="BACKTEST" />
            <h3 className="font-semibold">Backtest Performance</h3>
          </div>
          <span className="text-sm text-muted">{period}</span>
        </div>
      </div>

      {/* Warning Banner */}
      <div className="px-4 py-2 bg-yellow-500/10 border-b border-yellow-500/20">
        <div className="flex items-center gap-2 text-xs text-yellow-400">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <span>SIMULATED — Historical data, not actual trades. Past performance does not guarantee future results.</span>
        </div>
      </div>

      {/* Chart */}
      <div className="p-4">
        {activePoint && (
          <div className="mb-2 text-sm font-medium">
            Current: {formatValue(activePoint.value)}
          </div>
        )}
        {data.length === 0 ? (
          <div className="h-[200px] flex items-center justify-center text-muted text-sm">
            No backtest data available.
          </div>
        ) : (
          <DebouncedResponsiveContainer height={height}>
            <ComposedChart
              data={chartData}
              onMouseMove={(state) => {
                const index = getActiveTooltipIndex(state);
                if (typeof index === "number") {
                  setActivePointIndex(index);
                }
              }}
              onTouchStart={setActivePointFromState}
              onTouchMove={setActivePointFromState}
              onMouseLeave={() => setActivePointIndex(null)}
              onClick={(state) => {
                const index = getActiveTooltipIndex(state);
                if (typeof index === "number") {
                  setActivePointIndex(index);
                }
              }}
            >
              <defs>
                <linearGradient id="backtestGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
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
                      <div className="bg-zinc-900 border border-yellow-500/30 rounded-lg p-3 text-sm shadow-xl">
                        <div className="font-semibold text-white mb-1">{data.date}</div>
                        <div className="text-yellow-400">
                          Simulated Value: {formatValue(data.value)}
                        </div>
                        <div className="text-xs text-yellow-500/70 mt-1">
                          ⚠️ Backtest only
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="6 3"
                fill="url(#backtestGradient)"
              />
            </ComposedChart>
          </DebouncedResponsiveContainer>
        )}
      </div>

      {/* Footer Note */}
      <div className="px-4 pb-4">
        <p className="text-xs text-yellow-500/70">
          Shows where live performance may diverge from historical simulation.
        </p>
      </div>
    </div>
  );
}
