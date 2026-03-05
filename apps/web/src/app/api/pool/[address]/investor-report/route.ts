import { NextResponse } from "next/server";
import { normalizeInvestorReport } from "@/lib/metrics";
import { getFallbackInvestorReport } from "@/lib/investor-report-fallback";

const upstreamBase = process.env.ALGO_ENGINE_API_URL ?? process.env.NEXT_PUBLIC_API_URL;

const buildUpstreamUrl = (base: string, address: string) => {
  const normalized = base.endsWith("/") ? base.slice(0, -1) : base;
  return `${normalized}/api/pool/${address}/investor-report`;
};

const isUpstreamEnabled = (base: string | undefined): base is string => Boolean(base && !base.startsWith("/"));

const fetchUpstreamReport = async (address: string) => {
  const base = upstreamBase;
  if (!isUpstreamEnabled(base)) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(buildUpstreamUrl(base, address), {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });

    if (res.status === 404) return null;
    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json") ? await res.json() : await res.text();
    const data = typeof payload === "string" ? JSON.parse(payload) : payload;
    const report = data?.report ?? data;
    const normalized = normalizeInvestorReport(report);
    return normalized;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
};

export async function GET(_request: Request, { params }: { params: { address: string } }) {
  const upstreamReport = await fetchUpstreamReport(params.address);
  if (upstreamReport) {
    return NextResponse.json({ report: upstreamReport, fallback: false });
  }
  const fallback = getFallbackInvestorReport(params.address);
  return NextResponse.json({ report: fallback, fallback: true });
}
