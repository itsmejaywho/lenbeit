"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, type ReactNode } from "react";
import { adminTeamPath, roleLabels } from "../../lib/admin-labels";
import { adminNavItems } from "../../lib/admin-nav";
import { can, type Permission } from "../../lib/admin-roles";
import { adminSubNav } from "../../lib/admin-subnav";
import { DashboardAccountMenu } from "../dashboard/DashboardAccountMenu";
import { DemoRoleSwitcher } from "../dashboard/DemoRoleSwitcher";
import { isNavItemActive } from "../dashboard/NavItem";
import { SidebarNav } from "../dashboard/SidebarNav";
import { ClockIcon, ListIcon, SettingsIcon } from "../ui/icons";
import type { DropdownItem } from "../ui/Dropdown";
import { useAdminQueue } from "./AdminQueueContext";
import { SubNav } from "./SubNav";

export function AdminFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const drawer = useRef<HTMLDialogElement>(null);
  const { submissions, members, user } = useAdminQueue();
  const allowed = (permission: Permission) => can(user, permission);
  const dashboardUser = { name: user.name, emailVerified: true, verificationStatus: "approved" } as const;
  const active = adminNavItems.find((item) => isNavItemActive(item, pathname));
  const section = active && adminSubNav[active.id];
  const requestedQueue = searchParams.get("queue") ?? "all";
  const accountItems: DropdownItem[] = [
    { id: "activity", label: "My activity", icon: <ClockIcon />, onSelect: () => router.push("/admin#activity") },
  ];
  const settings = adminNavItems.find((item) => item.id === "settings");
  if (settings?.permission && allowed(settings.permission)) {
    accountItems.push({ id: settings.id, label: settings.label, icon: <SettingsIcon />, onSelect: () => router.push(settings.href) });
  }
  // TODO: Compute queue and flagged counts on the server after applying the administrator's access rules.
  const counts: Record<string, number> = { all: submissions.length };
  for (const submission of submissions) {
    for (const id of [submission.status, ...submission.flags]) counts[id] = (counts[id] ?? 0) + 1;
  }
  const subNavProps = section && {
    section,
    active: section.groups.some((group) => group.items.some(({ id }) => id === requestedQueue)) ? requestedQueue : "all",
    counts,
    team: allowed("manage_team") ? members.filter(({ removed }) => !removed) : [],
    inviteHref: allowed("manage_team") ? `${adminTeamPath}?invite=1` : undefined,
    view: searchParams.get("view"),
  };

  return (
    <div className="dashboard-viewport admin-viewport">
      <div className={`dashboard-shell admin-shell${subNavProps ? " admin-shell-has-subnav" : ""}`}>
        <SidebarNav items={adminNavItems} can={allowed} userStatus={dashboardUser} label="Admin dashboard" homeHref="/admin" badge={roleLabels[user.role]} accountItems={accountItems} />
        {subNavProps && (
          <aside className="admin-subnav-desktop">
            <SubNav {...subNavProps} />
          </aside>
        )}
        <div className="dashboard-main-column admin-main">
          <header className="admin-masthead">
            <div className="admin-masthead-location">
              <span className="admin-tag">{roleLabels[user.role]}</span>
              <span>{active?.label}</span>
            </div>
            {subNavProps && <button className="button button-outline admin-drawer-trigger" type="button" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><ListIcon /> Menu</button>}
            <DemoRoleSwitcher role={user.role} />
            <div className="admin-mobile-account"><DashboardAccountMenu userStatus={dashboardUser} location="header" palette items={accountItems} /></div>
          </header>
          {children}
        </div>
      </div>
      {subNavProps && (
        <dialog className="admin-drawer" aria-labelledby="admin-drawer-title" ref={drawer}>
          <header><h2 id="admin-drawer-title">{active?.label}</h2><form method="dialog"><button className="button button-outline">Close</button></form></header>
          <SubNav {...subNavProps} onNavigate={() => drawer.current?.close()} />
        </dialog>
      )}
    </div>
  );
}
