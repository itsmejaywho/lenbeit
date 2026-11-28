import type { SidebarNavItem } from "../components/dashboard/NavItem";
import { adminQueuePath, adminTeamPath } from "./admin-labels";
import type { Permission } from "./admin-roles";

export const adminNavItems: readonly SidebarNavItem<Permission>[] = [
  { id: "overview", label: "Overview", href: "/admin", icon: "home", exact: true },
  { id: "landlords", label: "Landlords", href: adminQueuePath, icon: "people", permission: "review_landlords" },
  { id: "listings", label: "Listings review", href: "/admin/listings", icon: "tag", comingSoon: true, permission: "manage_settings" },
  { id: "reports", label: "Reports", href: "/admin/reports", icon: "list", comingSoon: true, permission: "view_audit_log" },
  { id: "audit", label: "Audit log", href: "/admin/audit", icon: "archive", comingSoon: true, permission: "view_audit_log" },
  { id: "team", label: "Team", href: adminTeamPath, icon: "people-plus", permission: "manage_team" },
  { id: "settings", label: "Settings", href: "/admin/settings", icon: "settings", group: "bottom", permission: "manage_settings" },
];
