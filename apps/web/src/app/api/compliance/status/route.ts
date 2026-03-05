import { NextResponse } from "next/server";
import { evaluateJurisdiction, restrictedJurisdictions } from "@/lib/compliance";

export const dynamic = "force-dynamic";


export async function GET(request: Request) {
  const { countryCode, isRestricted } = evaluateJurisdiction(request.headers);

  return NextResponse.json(
    {
      countryCode,
      isRestricted,
      restrictedJurisdictions,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=300",
      },
    }
  );
}
