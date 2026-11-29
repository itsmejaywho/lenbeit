export const staffRoles = ["admin", "reviewer"] as const;
export type StaffRole = (typeof staffRoles)[number];

export const permissions = ["review_landlords", "view_documents", "reopen_cases", "manage_team", "view_audit_log", "manage_settings", "view_subscriptions", "manage_subscriptions"] as const;
export type Permission = (typeof permissions)[number];

const rolePermissions: Record<StaffRole, readonly Permission[]> = {
  admin: permissions,
  reviewer: ["review_landlords", "view_documents"],
};

export function can(user: { role: StaffRole }, permission: Permission) {
  return rolePermissions[user.role].includes(permission);
}
