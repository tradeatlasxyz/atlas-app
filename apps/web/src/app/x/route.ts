import { NextResponse } from "next/server";

// Simple HTTP redirect. This ensures non-JS clients (and tests) see a proper `Location` header.
export function GET() {
  const url = process.env.NEXT_PUBLIC_X_URL || "https://x.com/tradeatlas";
  return NextResponse.redirect(url, 307);
}
