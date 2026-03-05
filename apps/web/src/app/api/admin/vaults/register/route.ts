import { NextRequest, NextResponse } from "next/server";
import { getUpstreamApiRoot } from "@/lib/upstream-api";

export async function POST(request: NextRequest) {
  const upstream = getUpstreamApiRoot();
  if (!upstream) {
    return NextResponse.json(
      { error: "Upstream API is not configured. Set ALGO_ENGINE_API_URL or NEXT_PUBLIC_API_URL." },
      { status: 501 },
    );
  }

  const body = await request.text();
  const res = await fetch(`${upstream}/admin/vaults/register`, {
    method: "POST",
    headers: {
      "content-type": request.headers.get("content-type") ?? "application/json",
      Accept: "application/json",
    },
    body,
    cache: "no-store",
  });

  const contentType = res.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await res.json() : await res.text();
  return NextResponse.json(payload, { status: res.status });
}
