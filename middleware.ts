import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  verifyAdminSessionToken,
} from "@/lib/admin-session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect all /admin routes except /admin/login with HMAC-signed admin session cookie
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const rawCookie = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const verified = await verifyAdminSessionToken(rawCookie);

    if (!verified.valid) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
