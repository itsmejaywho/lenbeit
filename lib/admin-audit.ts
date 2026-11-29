import type { ReviewStatus, reviewDocuments } from "./admin-labels";
import { adminSubmissions, auditDocumentMetadata, auditNoteExamples, auditRejectionReasons, mockAdmins, type Submission, type TeamMember } from "./admin-placeholder";
import type { StaffRole } from "./admin-roles";
import type { SubscriptionStatus } from "./admin-subscriptions-placeholder";

export type SubscriptionAuditAction = "plan_changed" | "time_granted" | "subscription_canceled" | "note_added";
export type AuditAction = "submitted" | "claimed" | "unassigned" | "took_over" | "viewed_document" | "approved" | "rejected" | "reopened" | SubscriptionAuditAction;
export type DocumentKind = (typeof reviewDocuments)[number]["kind"];
export type SubscriptionAuditField = "plan" | "pendingPlan" | "billingCycle" | "status" | "amount" | "currentPeriodEnd" | "nextBillingAt" | "cancelAtPeriodEnd" | "cancelReason" | "notes";
export type SubscriptionAuditValue = string | number | boolean | null;
type AuditDetails = Readonly<{
  reason?: string;
  explanation?: string;
  documentKind?: DocumentKind;
  fileName?: string;
  fileSize?: string;
  checklist?: Readonly<Submission["checklist"]>;
  note?: string;
  previousAssignee?: string | null;
  subscription?: Readonly<{
    id: string;
    effective?: "now" | "next-period" | "period-end";
    months?: number;
    changes: readonly Readonly<{ field: SubscriptionAuditField; before: SubscriptionAuditValue; after: SubscriptionAuditValue }>[];
  }>;
}>;

export type AuditEntry = Readonly<{
  id: string;
  createdAt: string;
  actorId: string;
  actorName: string;
  actorRole: StaffRole | "landlord";
  action: AuditAction;
  targetType: "landlord";
  targetId: string;
  targetName: string;
  statusBefore: ReviewStatus | SubscriptionStatus | null;
  statusAfter: ReviewStatus | SubscriptionStatus;
  details: AuditDetails;
  ip: string;
}>;

function redactAuditText(value: string) {
  return value
    .replace(/(\b(?:id|passport|licen[cs]e)(?:\s+(?:number|no\.?))?\s*[:#]\s*)(?=[a-z0-9-]*\d)[a-z0-9-]+(?:[ -]\d+)*/gi, "$1[ID redacted]")
    .replace(/\b(?:\d[ -]?){8,}\d\b/g, "[ID redacted]")
    .replace(/\b[A-Z]{1,3}\d{6,12}[A-Z]?\b/g, "[ID redacted]");
}

export function logAction(entry: AuditEntry, entries: readonly AuditEntry[]): readonly AuditEntry[] {
  // The backend must write the actor from the session, inside the same transaction as the action. The browser must never send the actor.
  // TODO: Store entries in admin_audit_log (id, actor_user_id, actor_name_snapshot, actor_role, action, target_type,
  // target_id, status_before, status_after, details JSON, ip_address, created_at). Exclude secrets, document contents,
  // and full ID numbers. Give the application database user INSERT and SELECT only. Provide no update or delete endpoint.
  // TODO: Decide the retention period and state it in the privacy policy.
  const details = { ...entry.details };
  if (details.reason) details.reason = redactAuditText(details.reason);
  if (details.explanation) details.explanation = redactAuditText(details.explanation);
  if (details.note) details.note = redactAuditText(details.note);
  if (details.subscription) {
    details.subscription = { ...details.subscription, changes: details.subscription.changes.map((change) => {
      if (change.field !== "notes" && change.field !== "cancelReason") return change;
      const { before, after } = change;
      return { ...change, before: typeof before === "string" ? redactAuditText(before) : before, after: typeof after === "string" ? redactAuditText(after) : after };
    }) };
  }
  return [...entries, { ...entry, details }];
}

export function newestAuditFirst(a: AuditEntry, b: AuditEntry) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id, "en", { numeric: true });
}

export function isRemovedAuditActor(entry: AuditEntry, members: readonly TeamMember[]) {
  return entry.actorRole !== "landlord" && !members.some(({ id, removed }) => id === entry.actorId && !removed);
}

export function decisionActorName(submission: Submission, entries: readonly AuditEntry[], members: readonly TeamMember[]) {
  const decision = submission.decision;
  if (!decision) return;
  const latest = entries.findLast((entry) => entry.targetId === submission.id && entry.actorId === decision.reviewer && entry.action === submission.status);
  return latest?.actorName ?? members.find(({ id }) => id === decision.reviewer)?.name;
}

const auditClock = new Intl.DateTimeFormat("en-SG", {
  timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function auditTimestamp(value: string) {
  return auditClock.format(new Date(value));
}

export function auditDocumentDetails(kind: DocumentKind) {
  return { documentKind: kind, ...auditDocumentMetadata[kind] };
}

const actors = {
  mara: mockAdmins[0],
  eli: mockAdmins[1],
  nina: mockAdmins[2],
  former: { id: "admin-former", name: "Carlo Dizon", role: "reviewer" },
} as const;

type SeedStep = [time: string, actor: keyof typeof actors | "landlord", action: AuditAction, details?: AuditDetails];

const seedHistories: { target: number; steps: SeedStep[] }[] = [
  { target: 1, steps: [["26T01:10", "landlord", "submitted"], ["26T03:15", "eli", "claimed"], ["26T03:30", "eli", "unassigned"]] },
  { target: 2, steps: [["24T02:20", "landlord", "submitted"]] },
  { target: 4, steps: [
    ["25T01:20", "landlord", "submitted"], ["25T03:00", "eli", "claimed"], ["25T03:45", "mara", "took_over"],
    ["25T03:50", "mara", "viewed_document", { documentKind: "id" }], ["25T04:02", "mara", "note_added"],
  ] },
  { target: 5, steps: [
    ["23T01:15", "landlord", "submitted"], ["23T03:10", "eli", "claimed"],
    ["23T03:25", "eli", "viewed_document", { documentKind: "proof" }], ["23T03:32", "eli", "note_added"],
  ] },
  { target: 6, steps: [
    ["21T02:15", "landlord", "submitted"], ["21T04:15", "former", "viewed_document", { documentKind: "id" }],
    ["23T01:05", "nina", "claimed"], ["23T01:12", "nina", "viewed_document", { documentKind: "id" }],
    ["23T01:18", "nina", "viewed_document", { documentKind: "proof" }], ["23T01:31", "nina", "note_added"], ["23T01:45", "nina", "approved"],
  ] },
  { target: 7, steps: [
    ["22T02:00", "landlord", "submitted"], ["22T04:10", "mara", "claimed"],
    ["22T04:30", "mara", "rejected", { reason: "The supporting letter was incomplete.", checklist: { identity: true, name: true, contact: false, proof: false, flags: false } }],
    ["24T01:15", "mara", "reopened"], ["24T01:30", "mara", "note_added"], ["24T02:10", "mara", "approved"],
  ] },
  { target: 8, steps: [
    ["20T03:05", "landlord", "submitted"], ["22T01:05", "eli", "claimed"],
    ["22T01:15", "eli", "viewed_document", { documentKind: "id" }], ["22T01:32", "eli", "rejected"],
  ] },
  { target: 9, steps: [["21T01:10", "landlord", "submitted"], ["23T02:40", "nina", "claimed"], ["23T03:05", "nina", "rejected"]] },
];

const nextStatus: Partial<Record<AuditAction, ReviewStatus>> = {
  submitted: "pending", claimed: "in-review", unassigned: "pending", took_over: "in-review",
  approved: "approved", rejected: "rejected", reopened: "in-review",
};

const seedEntries = seedHistories.flatMap(({ target, steps }) => {
  const submission = adminSubmissions[target - 1];
  let status: ReviewStatus | null = null;
  let assignee: string | null = null;
  return steps.map(([time, actorKey, action, details]): Omit<AuditEntry, "id"> => {
    const actor = actorKey === "landlord" ? { id: submission.id, name: submission.name, role: "landlord" as const } : actors[actorKey];
    const statusBefore = status;
    status = nextStatus[action] ?? status ?? "pending";
    let snapshot: AuditDetails = details ?? {};
    if (action === "claimed" || action === "unassigned" || action === "took_over") {
      snapshot = { previousAssignee: assignee };
      assignee = action === "unassigned" ? null : actor.name;
    } else if (action === "reopened") {
      assignee = actor.name;
    } else if (action === "approved" || action === "rejected") {
      const checklist = { ...(details?.checklist ?? submission.checklist) };
      const explanation = details?.reason ?? submission.decision?.reason;
      snapshot = action === "approved" ? { checklist } : { reason: auditRejectionReasons[submission.id], explanation, checklist };
    } else if (action === "viewed_document" && details?.documentKind) {
      snapshot = auditDocumentDetails(details.documentKind);
    } else if (action === "note_added") {
      snapshot = { note: auditNoteExamples[submission.id] ?? submission.notes[0] };
    }
    return {
      createdAt: `2026-11-${time}:00.000Z`, actorId: actor.id, actorName: actor.name, actorRole: actor.role,
      action, targetType: "landlord", targetId: submission.id, targetName: submission.name,
      statusBefore, statusAfter: status, details: snapshot, ip: `192.0.2.${target + 10}`,
    };
  });
});

export const initialAuditEntries = seedEntries.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  .reduce<readonly AuditEntry[]>((entries, entry, index) => logAction({ ...entry, id: `audit-${index + 1}` }, entries), []);
