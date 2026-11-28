import type { SidebarNavItem } from "../components/dashboard/NavItem";

export const adminNavItems: readonly SidebarNavItem[] = [
  { id: "overview", label: "Overview", href: "/admin", icon: "home", exact: true },
  { id: "landlords", label: "Landlords", href: "/admin/landlords", icon: "people" },
  { id: "listings", label: "Listings review", href: "/admin/listings", icon: "tag", comingSoon: true },
  { id: "reports", label: "Reports", href: "/admin/reports", icon: "list", comingSoon: true },
  { id: "audit", label: "Audit log", href: "/admin/audit", icon: "archive", comingSoon: true },
  { id: "settings", label: "Settings", href: "/admin/settings", icon: "settings", group: "bottom" },
];
