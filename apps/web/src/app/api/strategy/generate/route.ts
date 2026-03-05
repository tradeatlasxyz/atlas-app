import { NextRequest, NextResponse } from "next/server";
import { getUpstreamApiBase } from "@/lib/upstream-api";

type StrategyParams = {
  asset?: string;
  timeframe?: string;
  risk?: string;
  strategyType?: string;
};

const buildFallbackReport = (params: StrategyParams) => {
  const asset = params.asset ?? "BTC";
  const timeframe = params.timeframe ?? "1H";
  const risk = params.risk ?? "moderate";
  const strategyType = params.strategyType ?? "momentum";

  return {
    id: `demo-${Date.now()}`,
    asset,
    timeframe,
    risk,
    strategy_type: strategyType,
    metrics: {
      sharpe: 1.8,
      total_return: 0.42,
      max_drawdown: -0.05,
      win_rate: 0.58,
      trade_count: 120,
      avg_trade_duration: "2h",
    },
    equity_curve: Array.from({ length: 30 }).map((_, idx) => ({
      date: new Date(Date.now() - (30 - idx) * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
      value: 100 + idx * 2,
    })),
    trades: Array.from({ length: 8 }).map((_, idx) => ({
      timestamp: Date.now() - idx * 6 * 60 * 60 * 1000,
      side: idx % 2 === 0 ? "long" : "short",
      size: 0.5,
      entry_price: 42000 + idx * 150,
      exit_price: 42150 + idx * 150,
      pnl: 25,
    })),
    description: "AI-generated momentum strategy focused on risk-adjusted returns.",
    report_url: "/reports/sample.html",
    generation_number: 1,
    passed_curation: true,
  };
};

export async function POST(request: NextRequest) {
  const upstream = getUpstreamApiBase();
  const body = await request.text();
  const parsed = (() => {
    try {
      return JSON.parse(body || "{}") as StrategyParams;
    } catch {
      return {} as StrategyParams;
    }
  })();

  if (upstream) {
    try {
      const res = await fetch(`${upstream}/strategy/generate`, {
        method: "POST",
        headers: {
          "content-type": request.headers.get("content-type") ?? "application/json",
          Accept: "application/json",
        },
        body,
        cache: "no-store",
      });

      if (res.ok) {
        const contentType = res.headers.get("content-type") ?? "";
        const payload = contentType.includes("application/json") ? await res.json() : await res.text();
        return NextResponse.json(payload, { status: res.status });
      }
    } catch {
      // Fall through to fallback response
    }
  }

  const fallback = buildFallbackReport(parsed);
  return NextResponse.json({ report: fallback, fallback: true });
}
