import { NextResponse, type NextRequest } from "next/server";
import { demoRoleCookie } from "./lib/demo-role";

export function proxy(request: NextRequest) {
  // TODO: Verify the authenticated admin role on every backend request. This cookie only controls the local demo.
  if (process.env.NODE_ENV !== "development" || request.cookies.get(demoRoleCookie)?.value !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: "/admin/:path*" };
