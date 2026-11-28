"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { adminNavItems } from "../../lib/admin-nav";
import { currentAdmin, mockAdmins } from "../../lib/admin-placeholder";
import { adminSubNav } from "../../lib/admin-subnav";
import { DashboardAccountMenu } from "../dashboard/DashboardAccountMenu";
import { DemoRoleSwitcher } from "../dashboard/DemoRoleSwitcher";
import { isNavItemActive } from "../dashboard/NavItem";
import { SidebarNav } from "../dashboard/SidebarNav";
import { ListIcon, SettingsIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { SubNav } from "./SubNav";

const adminUser = { name: currentAdmin.name, emailVerified: true, verificationStatus: "approved" } as const;

export function AdminFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const drawer = useRef<HTMLDialogElement>(null);
  const { submissions } = useAdminQueue();
  const active = adminNavItems.find((item) => isNavItemActive(item, pathname));
  const section = active && adminSubNav[active.id];
  const requestedQueue = searchParams.get("queue");
  const activeQueue = section?.groups.some((group) => group.items.some((item) => item.id === requestedQueue)) ? requestedQueue : "all";
  const view = searchParams.get("view");
  const accountItems = adminNavItems.filter((item) => item.id === "settings").map(({ id, label, href }) => ({
    id, label, icon: <SettingsIcon />, onSelect: () => router.push(href),
  }));
  // TODO: Compute queue and flagged counts on the server after applying the administrator's access rules.
  const counts: Record<string, number> = { all: submissions.length };
  for (const submission of submissions) {
    for (const id of [submission.status, ...submission.flags]) counts[id] = (counts[id] ?? 0) + 1;
  }

  return (
    <div className="dashboard-viewport admin-viewport">
      <div className={`dashboard-shell admin-shell${section ? " admin-shell-has-subnav" : ""}`}>
        <SidebarNav items={adminNavItems} userStatus={adminUser} label="Admin dashboard" homeHref="/admin" badge="Admin" accountItems={accountItems} />
        {section && (
          <aside className="admin-subnav-desktop">
            <SubNav section={section} active={activeQueue ?? "all"} counts={counts} team={mockAdmins} view={view} />
          </aside>
        )}
        <div className="dashboard-main-column admin-main">
          <header className="admin-masthead">
            <div className="admin-masthead-location">
              <span className="admin-tag">Admin</span>
              <span>{active?.label}</span>
            </div>
            {section && <button className="button button-outline admin-drawer-trigger" type="button" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><ListIcon /> Menu</button>}
            <DemoRoleSwitcher role="admin" />
            <div className="admin-mobile-account"><DashboardAccountMenu userStatus={adminUser} location="header" palette items={accountItems} /></div>
          </header>
          {children}
        </div>
      </div>
      {section && (
        <dialog className="admin-drawer" aria-labelledby="admin-drawer-title" ref={drawer}>
          <header><h2 id="admin-drawer-title">{active?.label}</h2><form method="dialog"><button className="button button-outline">Close</button></form></header>
          <SubNav section={section} active={activeQueue ?? "all"} counts={counts} team={mockAdmins} view={view} onNavigate={() => drawer.current?.close()} />
        </dialog>
      )}
    </div>
  );
}
