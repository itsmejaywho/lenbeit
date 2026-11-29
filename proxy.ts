import { NextResponse, type NextRequest } from "next/server";
import { adminAuditPath } from "./lib/admin-labels";
import { adminNavItems } from "./lib/admin-nav";
import { can } from "./lib/admin-roles";
import { demoRoleCookie, readDemoRole } from "./lib/demo-role";

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin/accept-invite") return NextResponse.next();
  // UX only. This is NOT security. The PHP backend must check the permission on every request.
  // TODO: Require two-factor authentication for staff. Public registration must never create reviewers or admins.
  const role = readDemoRole(request.cookies.get(demoRoleCookie)?.value);
  if (process.env.NODE_ENV !== "development" || role === "landlord") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  let pathname = request.nextUrl.pathname;
  try {
    pathname = decodeURI(pathname);
  } catch {
    // Leave malformed paths to Next.js while checking any recognizable prefix below.
  }
  const isOldAuditPath = pathname === "/admin/audit";
  const route = isOldAuditPath ? adminAuditPath : pathname;
  const restricted = adminNavItems.find(({ href, permission }) => permission && (route === href || route.startsWith(`${href}/`)));
  if (restricted?.permission && !can({ role }, restricted.permission)) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }
  if (isOldAuditPath) return NextResponse.redirect(new URL(`${adminAuditPath}${request.nextUrl.search}`, request.url));
  return NextResponse.next();
}

export const config = { matcher: "/admin/:path*" };
