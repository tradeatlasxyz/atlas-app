"use client";
import { HistoryPoint } from "@/lib/metrics";
import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { DebouncedResponsiveContainer } from "./charts/DebouncedResponsiveContainer";

export function PerformanceChart({
  data,
  height = 300,
  dataKey = "price",
}: {
  data: HistoryPoint[];
  height?: number;
  dataKey?: "price" | "tvl";
}) {
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const chartData = data.map((d) => ({
    date: new Date(d.timestamp).toLocaleDateString(),
    price: d.sharePrice,
    tvl: d.tvl,
    timestamp: d.timestamp,
  }));

  const formatValue = (value: number) => {
    if (dataKey === "tvl") {
      return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    }
    return `$${value.toFixed(4)}`;
  };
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
    <div>
      {activePoint && (
        <div className="mb-2 text-sm font-medium">
          Current: {formatValue(activePoint[dataKey])}
        </div>
      )}
      <DebouncedResponsiveContainer height={height}>
      <LineChart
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
        <XAxis dataKey="date" stroke="#888" fontSize={12} />
        <YAxis 
          stroke="#888" 
          fontSize={12}
          tickFormatter={(value) => dataKey === "tvl" ? `$${(value / 1000).toFixed(1)}K` : `$${value.toFixed(2)}`}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              const data = payload[0].payload;
              return (
                <div className="bg-surface-active border border-border rounded-lg p-2 text-sm">
                  <div className="font-semibold">{data.date}</div>
                  <div>{dataKey === "tvl" ? "TVL" : "Price"}: {formatValue(data[dataKey])}</div>
                </div>
              );
            }
            return null;
          }}
        />
        <Line
          type="monotone"
          dataKey={dataKey}
          stroke="#3b82f6"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
      </DebouncedResponsiveContainer>
    </div>
  );
}
