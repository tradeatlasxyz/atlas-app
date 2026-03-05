import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "atlas_private";

export async function POST(request: NextRequest) {
  try {
    const { password } = (await request.json().catch(() => ({}))) as { password?: unknown };
    const expected = process.env.PRIVATE_AREA_PASSWORD;

    if (!expected) {
      return NextResponse.json(
        { status: "fail", msg: "PRIVATE_AREA_PASSWORD is not configured on the server." },
        { status: 500 },
      );
    }

    if (typeof password !== "string" || password !== expected) {
      return NextResponse.json({ status: "fail", msg: "Invalid password." }, { status: 401 });
    }

    const res = NextResponse.json({ status: "success" });
    res.cookies.set(COOKIE_NAME, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });
    return res;
  } catch (err: any) {
    return NextResponse.json({ status: "fail", msg: err?.message || "Login failed." }, { status: 400 });
  }
}

