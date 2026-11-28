import { staffRoles, type Permission, type StaffRole } from "./admin-roles";
import type { AuditAction, AuditEntry } from "./admin-audit";

export const adminQueuePath = "/admin/landlords";
export const adminTeamPath = "/admin/team";
export const adminAuditPath = "/admin/audit-log";

export const roleLabels = { admin: "Admin", reviewer: "Reviewer" } satisfies Record<StaffRole, string>;
export const auditRoleLabels = { ...roleLabels, landlord: "Landlord" };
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

export const auditActionCopy = {
  submitted: { label: "Submitted", verb: "submitted the application for", history: "Submitted by" },
  claimed: { label: "Claimed", verb: "claimed", history: "Claimed by" },
  unassigned: { label: "Unassigned", verb: "unassigned", history: "Unassigned by" },
  took_over: { label: "Took over", verb: "took over the review for", history: "Taken over by" },
  viewed_document: { label: "Viewed document", verb: "viewed a document for", history: "Document viewed by" },
  note_added: { label: "Note added", verb: "added a note for", history: "Note added by" },
  approved: { label: "Approved", verb: "approved", history: "Approved by" },
  rejected: { label: "Rejected", verb: "rejected", history: "Rejected by" },
  reopened: { label: "Reopened", verb: "reopened the case for", history: "Reopened by" },
} satisfies Record<AuditAction, { label: string; verb: string; history: string }>;

export function auditSentence(entry: AuditEntry) {
  if (entry.action === "submitted" && entry.actorId === entry.targetId) return `${entry.actorName} submitted an application.`;
  const sentence = `${entry.actorName} ${auditActionCopy[entry.action].verb} ${entry.targetName}`;
  const detail = entry.details.explanation ?? entry.details.reason ?? auditDocumentLabel(entry);
  return detail ? `${sentence} · ${detail}` : sentence;
}

export function auditHistorySentence(entry: AuditEntry) {
  return `${auditActionCopy[entry.action].history} ${entry.actorName}`;
}

export function auditDocumentLabel(entry: AuditEntry) {
  return reviewDocuments.find(({ kind }) => kind === entry.details.documentKind)?.label;
}

export function auditDetailLabel(entry: AuditEntry) {
  const detail = entry.details.reason ?? auditDocumentLabel(entry);
  if (detail) return detail;
  const checklist = entry.details.checklist;
  if (checklist) return `${Object.values(checklist).filter(Boolean).length}/${Object.keys(checklistLabels).length} checklist items completed`;
  return auditActionCopy[entry.action].label;
}

export const auditDetailsCopy = {
  checked: "Checked",
  notChecked: "Not checked",
  incompleteChecklist: "Incomplete checklist",
  reason: "Reason:",
  document: "Document:",
  internalNote: "Internal note:",
  showFullNote: "Show full note",
  showLess: "Show less",
  wasUnassigned: "Was unassigned",
  previouslyAssignedTo: (name: string) => `Previously assigned to ${name}`,
};

export function reviewDecisionSummary(status: ReviewStatus, name: string, date: string, compact: boolean) {
  return `${compact ? statusLabels[status] : "Reviewed"} by ${compact ? name.split(" ")[0] : name} · ${date}`;
}
