"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { DashboardUserStatus } from "../../lib/mock-user";
import { landingPageContent } from "../../lib/placeholder-data";
import type { DropdownItem } from "../ui/Dropdown";
import { DashboardAccountMenu } from "./DashboardAccountMenu";
import { NavItem, type SidebarNavItem } from "./NavItem";

export function SidebarNav<Permission extends string>({ items, can, userStatus, label = "Landlord dashboard", homeHref = "/dashboard", badge, accountItems }: {
  items: readonly SidebarNavItem<Permission>[];
  can?: (permission: Permission) => boolean;
  userStatus: DashboardUserStatus;
  label?: string;
  homeHref?: string;
  badge?: string;
  accountItems?: readonly DropdownItem[];
}) {
  const pathname = usePathname();
  const visible = items.filter(({ permission, lockWhenDenied }) => permission === undefined || lockWhenDenied || can?.(permission));
  const mainItems = visible.filter((item) => item.group !== "bottom");
  const bottomItems = visible.filter((item) => item.group === "bottom");

  return (
    <>
      <aside className="dashboard-sidebar" aria-label={label}>
        <Link className="dashboard-sidebar-logo" href={homeHref} aria-label={`${landingPageContent.brand} ${badge ?? "dashboard"}`}>
          <span className="brand-mark" aria-hidden="true">{landingPageContent.brand.charAt(0)}</span>
        </Link>
        {badge && <span className="dashboard-sidebar-badge">{badge}</span>}
        <nav className="dashboard-nav" aria-label={label}>
          <div className="dashboard-nav-group">
            {mainItems.map((item) => <NavItem key={item.id} item={item} can={can} currentPath={pathname} userStatus={userStatus} mode="desktop" />)}
          </div>
          <div className="dashboard-nav-bottom">
            <div className="dashboard-nav-group">
              {bottomItems.map((item) => <NavItem key={item.id} item={item} can={can} currentPath={pathname} userStatus={userStatus} mode="desktop" />)}
            </div>
            <DashboardAccountMenu userStatus={userStatus} location="sidebar" palette={Boolean(badge)} items={accountItems} />
          </div>
        </nav>
      </aside>
      <nav className="dashboard-mobile-nav" aria-label={label} style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}>
        {visible.map((item) => <NavItem key={item.id} item={item} can={can} currentPath={pathname} userStatus={userStatus} mode="mobile" />)}
      </nav>
    </>
  );
}
