"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DashboardUserStatus } from "../../lib/mock-user";
import { landingPageContent } from "../../lib/placeholder-data";
import type { DropdownItem } from "../ui/Dropdown";
import { DashboardAccountMenu } from "./DashboardAccountMenu";
import { NavItem, type SidebarNavItem } from "./NavItem";

export function SidebarNav({ items, userStatus, label = "Landlord dashboard", homeHref = "/dashboard", badge, accountItems }: {
  items: readonly SidebarNavItem[];
  userStatus: DashboardUserStatus;
  label?: string;
  homeHref?: string;
  badge?: string;
  accountItems?: readonly DropdownItem[];
}) {
  const pathname = usePathname();
  const mainItems = items.filter((item) => item.group !== "bottom");
  const bottomItems = items.filter((item) => item.group === "bottom");

  return (
    <>
      <aside className="dashboard-sidebar" aria-label={label}>
        <Link className="dashboard-sidebar-logo" href={homeHref} aria-label={`${landingPageContent.brand} ${badge ?? "dashboard"}`}>
          <span className="brand-mark" aria-hidden="true">{landingPageContent.brand.charAt(0)}</span>
        </Link>
        {badge && <span className="dashboard-sidebar-badge">{badge}</span>}
        <nav className="dashboard-nav" aria-label={label}>
          <div className="dashboard-nav-group">
            {mainItems.map((item) => <NavItem key={item.id} item={item} currentPath={pathname} userStatus={userStatus} mode="desktop" />)}
          </div>
          <div className="dashboard-nav-bottom">
            <div className="dashboard-nav-group">
              {bottomItems.map((item) => <NavItem key={item.id} item={item} currentPath={pathname} userStatus={userStatus} mode="desktop" />)}
            </div>
            <DashboardAccountMenu userStatus={userStatus} location="sidebar" palette={Boolean(badge)} items={accountItems} />
          </div>
        </nav>
      </aside>
      <nav className="dashboard-mobile-nav" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => <NavItem key={item.id} item={item} currentPath={pathname} userStatus={userStatus} mode="mobile" />)}
      </nav>
    </>
  );
}
