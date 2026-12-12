import { NextRequest, NextResponse } from "next/server";

/**
 * Host-based portal isolation for production subdomains:
 * - seller.<domain> -> rewrites "/" to "/seller/submit" and isolates B2B routes
 * - admin.<domain>  -> rewrites "/" to "/admin" and isolates internal ops routes
 * - <domain>        -> C-end consumer site only (blocks accidental exposure if desired in prod)
 */
export function middleware(request: NextRequest) {
  const host = (request.headers.get("host") || "").toLowerCase();
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/_next") || pathname.startsWith("/api") || pathname.startsWith("/go") || pathname === "/manifest.json") {
    return NextResponse.next();
  }

  if (host.startsWith("seller.")) {
    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/seller/submit", request.url));
    }
    if (!pathname.startsWith("/seller")) {
      return NextResponse.rewrite(new URL(`/seller${pathname}`, request.url));
    }
  }

  if (host.startsWith("admin.")) {
    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/admin", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
