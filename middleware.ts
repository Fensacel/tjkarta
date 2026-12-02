import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, homeForRole, verifySession } from "@/lib/auth/token";

/**
 * Role-based route protection at the edge.
 *
 * - `/admin/*` requires ADMIN
 * - `/driver/*` requires DRIVER
 * - `/login` is skipped for already authenticated users
 *
 * Fine-grained ownership checks (for example "driver may only change the bus
 * assigned to them") always run again server-side in the route handlers; this
 * middleware is only the first gate.
 */
const PROTECTED: Array<{ prefix: string; role: "ADMIN" | "DRIVER" }> = [
  { prefix: "/admin", role: "ADMIN" },
  { prefix: "/driver", role: "DRIVER" },
  { prefix: "/analytics", role: "ADMIN" },
];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(new URL(homeForRole(session.role), request.url));
    }
    return NextResponse.next();
  }

  const required = PROTECTED.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );

  if (!required) return NextResponse.next();

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (session.role !== required.role) {
    return NextResponse.redirect(new URL(homeForRole(session.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/driver/:path*", "/analytics", "/login"],
};