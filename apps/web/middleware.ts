import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Middleware for hostname-based routing:
 * - tradeatlas.xyz (main domain) -> Shows Coming Soon page
 * - app.tradeatlas.xyz (app subdomain) -> Shows full application
 * - localhost/dev -> Shows full application (for development)
 */
export function middleware(request: NextRequest) {
  // nextUrl.hostname is normalized and excludes port, so use it for host-based routing.
  const hostname = request.nextUrl.hostname.toLowerCase();
  const pathname = request.nextUrl.pathname;

  // Check if this is the main marketing domain (not app subdomain)
  const isMainDomain =
    hostname === "tradeatlas.xyz" ||
    hostname === "www.tradeatlas.xyz";

  // If on main domain, rewrite all requests to the coming-soon page
  // Exception: allow API routes and static assets to work normally
  if (isMainDomain) {
    // Allow these paths to pass through normally
    const allowedPaths = [
      "/docs",
      "/coming-soon",
      "/_next",
      "/api",
      "/favicon.ico",
      "/images",
      "/x",
    ];

    const shouldPassThrough = allowedPaths.some((path) =>
      pathname.startsWith(path)
    );

    if (!shouldPassThrough) {
      // Rewrite to coming-soon page (URL stays the same, content changes)
      return NextResponse.rewrite(new URL("/coming-soon", request.url));
    }
  }

  // For app.tradeatlas.xyz, localhost, or any other domain - serve full app
  return NextResponse.next();
}

// Configure which paths this middleware runs on
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
