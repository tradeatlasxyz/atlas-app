import { NextRequest, NextResponse } from "next/server";

const PRIVATE_PREFIX = "/private";
const LOGIN_PATH = "/private/login";
const LOGIN_API_PREFIX = "/api/private/login";
const COOKIE_NAME = "atlas_private";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith(PRIVATE_PREFIX)) return NextResponse.next();
  if (pathname === LOGIN_PATH) return NextResponse.next();
  if (pathname.startsWith(LOGIN_API_PREFIX)) return NextResponse.next();

  const cookie = request.cookies.get(COOKIE_NAME)?.value;
  if (cookie === "1") return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = LOGIN_PATH;
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/private/:path*"],
};

