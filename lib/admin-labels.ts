import { staffRoles, type Permission, type StaffRole } from "./admin-roles";

export const adminQueuePath = "/admin/landlords";
export const adminTeamPath = "/admin/team";

export const roleLabels = { admin: "Admin", reviewer: "Reviewer" } satisfies Record<StaffRole, string>;
export const staffRoleOptions = staffRoles.map((id) => ({ id, label: roleLabels[id] }));
export const memberStatusLabels = { active: "Active", invited: "Invited", deactivated: "Deactivated" } as const;
export type MemberStatus = keyof typeof memberStatusLabels;
export const permissionLabels = {
  review_landlords: "Review landlord applications",
  view_documents: "View verification documents",
  reopen_cases: "Reopen cases",
  manage_team: "Manage the team",
  view_audit_log: "View the audit log",
  manage_settings: "Manage settings",
} satisfies Record<Permission, string>;

export const statusLabels = {
  pending: "Pending",
  "in-review": "In review",
  approved: "Approved",
  rejected: "Rejected",
} as const;

export type ReviewStatus = keyof typeof statusLabels;
export const reviewStatuses = Object.keys(statusLabels) as ReviewStatus[];

export const flagLabels = {
  "duplicate-phone": "Duplicate phone",
  "name-mismatch": "Name mismatch",
  "expired-id": "Expired ID",
} as const;

export type ReviewFlag = keyof typeof flagLabels;
export const reviewFlags = Object.keys(flagLabels) as ReviewFlag[];

export const idLabels = { passport: "Passport", "drivers-license": "Driver’s license", "national-id": "National ID" } as const;
export const proofLabels = { "tax-document": "Tax receipt", "utility-bill": "Utility bill", authorization: "Authorization letter" } as const;

export const reviewDocuments = [
  { kind: "id", label: "Government ID" },
  { kind: "proof", label: "Property proof" },
] as const;

export const checklistLabels = {
  identity: "ID is valid and readable",
  name: "Name matches the submission",
  contact: "Contact details are verified",
  proof: "Proof of ownership or authority is valid",
  flags: "All flags have been addressed",
} as const;
