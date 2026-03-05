import { NextRequest, NextResponse } from "next/server";
import { getAtlasApiBase } from "@/lib/upstream-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const proxyRequest = async (request: NextRequest, path: string) => {
  const upstream = getAtlasApiBase();
  if (!upstream) {
    return NextResponse.json(
      { error: "Upstream API is not configured. Set NEXT_PUBLIC_API_URL." },
      { status: 501 },
    );
  }

  const target = new URL(`${upstream}${path}`);
  target.search = request.nextUrl.search;

  try {
    const res = await fetch(target.toString(), {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const payload = await res.json();
      return NextResponse.json(payload, { status: res.status });
    }

    const payload = await res.text();
    return new NextResponse(payload, {
      status: res.status,
      headers: { "content-type": contentType || "text/plain" },
    });
  } catch (error: any) {
    console.error("Referral address proxy failed:", error?.message || error);
    return NextResponse.json({ error: error?.message || "Upstream API request failed" }, { status: 502 });
  }
};

export async function GET(
  request: NextRequest,
  { params }: { params: { address: string } },
) {
  return proxyRequest(request, `/referrals/${params.address}`);
}
