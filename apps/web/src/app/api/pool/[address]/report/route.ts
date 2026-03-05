import { NextResponse } from "next/server";

export async function GET(_request: Request, { params }: { params: { address: string } }) {
  return NextResponse.json({ reportUrl: null, vaultAddress: params.address }, { status: 404 });
}
