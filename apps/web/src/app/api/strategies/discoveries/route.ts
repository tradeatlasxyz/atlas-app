import { NextRequest, NextResponse } from "next/server";
import { getUpstreamApiBase } from "@/lib/upstream-api";

export async function GET(request: NextRequest) {
  const upstream = getUpstreamApiBase();
  if (!upstream) {
    return NextResponse.json(
      { error: "Upstream API is not configured. Set ALGO_ENGINE_API_URL or NEXT_PUBLIC_API_URL." },
      { status: 501 },
    );
  }

  const target = new URL(`${upstream}/strategies/discoveries`);
  target.search = request.nextUrl.search;

  const res = await fetch(target.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  const contentType = res.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await res.json() : await res.text();
  return NextResponse.json(payload, { status: res.status });
}
