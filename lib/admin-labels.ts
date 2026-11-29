import { staffRoles, type Permission, type StaffRole } from "./admin-roles";
import type { AuditAction, AuditEntry, SubscriptionAuditField } from "./admin-audit";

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
  view_subscriptions: "View subscriptions",
  manage_subscriptions: "Manage subscriptions",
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
  plan_changed: { label: "Plan changed", verb: "changed the subscription plan for", history: "Plan changed by" },
  time_granted: { label: "Free time granted", verb: "granted free subscription time to", history: "Free time granted by" },
  subscription_canceled: { label: "Subscription canceled", verb: "canceled the subscription for", history: "Subscription canceled by" },
} satisfies Record<AuditAction, { label: string; verb: string; history: string }>;

function entryActionCopy(entry: AuditEntry) {
  const { action, details } = entry;
  if (action === "note_added" && details.subscription) {
    return { label: "Subscription note added", verb: "updated subscription notes for", history: "Subscription note added by" };
  }
  if (action === "plan_changed" && details.subscription?.effective === "next-period") {
    return { label: "Plan change scheduled", verb: "scheduled a plan change for", history: "Plan change scheduled by" };
  }
  if (action === "subscription_canceled" && details.subscription?.effective === "period-end") {
    return { label: "Cancellation scheduled", verb: "scheduled a subscription cancellation for", history: "Subscription cancellation scheduled by" };
  }
  return auditActionCopy[action];
}

export function auditActionLabel(entry: AuditEntry) {
  return entryActionCopy(entry).label;
}

export function auditSentence(entry: AuditEntry) {
  if (entry.action === "submitted" && entry.actorId === entry.targetId) return `${entry.actorName} submitted an application.`;
  const sentence = `${entry.actorName} ${entryActionCopy(entry).verb} ${entry.targetName}`;
  const detail = entry.details.explanation ?? entry.details.reason ?? auditDocumentLabel(entry);
  return detail ? `${sentence} · ${detail}` : sentence;
}

export function auditHistorySentence(entry: AuditEntry) {
  return `${entryActionCopy(entry).history} ${entry.actorName}`;
}

export function auditDocumentLabel(entry: AuditEntry) {
  return reviewDocuments.find(({ kind }) => kind === entry.details.documentKind)?.label;
}

export function auditDetailLabel(entry: AuditEntry) {
  const detail = entry.details.reason ?? auditDocumentLabel(entry);
  if (detail) return detail;
  const checklist = entry.details.checklist;
  if (checklist) return `${Object.values(checklist).filter(Boolean).length}/${Object.keys(checklistLabels).length} checklist items completed`;
  return auditActionLabel(entry);
}

export const subscriptionAuditFieldLabels = {
  plan: "Plan", pendingPlan: "Scheduled plan", billingCycle: "Billing cycle", status: "Status", amount: "Amount",
  currentPeriodEnd: "Current period end", nextBillingAt: "Next billing", cancelAtPeriodEnd: "Cancel at period end",
  cancelReason: "Cancellation reason", notes: "Notes",
} satisfies Record<SubscriptionAuditField, string>;

export const subscriptionAuditTimingLabels = { now: "Now", "next-period": "Next period", "period-end": "At period end" } as const;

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
