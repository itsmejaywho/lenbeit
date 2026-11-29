"use client";

import { createContext, useCallback, useContext, useReducer, useState, useSyncExternalStore, type ReactNode } from "react";
import { auditDocumentDetails, initialAuditEntries, logAction, type AuditAction, type AuditEntry, type DocumentKind } from "../../lib/admin-audit";
import type { ReviewStatus } from "../../lib/admin-labels";
import { adminSubmissions, demoStaff, mockAdmins, type Submission, type TeamMember } from "../../lib/admin-placeholder";
import { applyReviewAction, type ReviewAction } from "../../lib/admin-review";
import { can, type StaffRole } from "../../lib/admin-roles";
import { applySubscriptionAction, type SubscriptionAction } from "../../lib/admin-subscription-actions";
import { mockSubscriptions, type AdminSubscription } from "../../lib/admin-subscriptions-placeholder";
import { applyTeamAction, type TeamAction } from "../../lib/admin-team";
import { readMockTeam, subscribeMockTeam, updateMockTeam } from "../../lib/mock-team-store";

type ReviewSequence = { status: ReviewStatus; ids: string[] };
type Workspace = {
  submissions: Submission[];
  subscriptions: AdminSubscription[];
  auditEntries: readonly AuditEntry[];
  reviewActivity: Record<string, { lastActiveAt: string; reviewsDone: number }>;
};
type WorkspaceAction = { actor: TeamMember; members: TeamMember[] } & (
  | { type: "review"; id: string; action: ReviewAction; date: string }
  | { type: "document-view"; id: string; documentKind: DocumentKind; date: string }
  | { type: "subscription"; id: string; action: SubscriptionAction; date: string }
);

const reviewAuditActions: Partial<Record<ReviewAction["type"], AuditAction>> = {
  assign: "claimed", unassign: "unassigned", "take-over": "took_over", note: "note_added",
  approve: "approved", reject: "rejected", reopen: "reopened",
};

const AdminQueueContext = createContext<Pick<Workspace, "submissions" | "subscriptions" | "auditEntries"> & {
  members: TeamMember[];
  user: TeamMember;
  updateTeam: (action: TeamAction) => Promise<boolean>;
  viewDocument: (id: string, kind: DocumentKind) => void;
  updateReview: (id: string, action: ReviewAction) => void;
  updateSubscription: (id: string, action: SubscriptionAction) => boolean;
  reviewSequence: ReviewSequence | null;
  setReviewSequence: (sequence: ReviewSequence | null) => void;
} | null>(null);

function updateWorkspace(state: Workspace, event: WorkspaceAction): Workspace {
  const { actor } = event;
  if (actor.status !== "active" || actor.removed) return state;
  if (event.type === "subscription") {
    // TODO: Require manage_subscriptions for server-side mutations, validate each state transition, handle proration or timing,
    // and write the audit entry in the same transaction. Use the session for the actor and verified webhook events for payment changes.
    if (!can(actor, "manage_subscriptions")) return state;
    const current = state.subscriptions.find(({ id }) => id === event.id);
    const transition = current && applySubscriptionAction(current, event.action, event.date);
    if (!current || !transition) return state;
    return {
      ...state,
      subscriptions: state.subscriptions.map((subscription) => subscription === current ? transition.subscription : subscription),
      auditEntries: logAction({
        id: `audit-${state.auditEntries.length + 1}`, createdAt: event.date,
        actorId: actor.id, actorName: actor.name, actorRole: actor.role, action: transition.action,
        targetType: "landlord", targetId: current.landlordId, targetName: current.landlordName,
        statusBefore: current.status, statusAfter: transition.subscription.status, details: transition.details, ip: "192.0.2.20",
      }, state.auditEntries),
    };
  }

  const submission = state.submissions.find(({ id }) => id === event.id);
  if (!submission) return state;
  // TODO: Authorize document access on the server and audit every document view.
  if (event.type === "document-view" && !can(actor, "view_documents")) return state;
  const revised = event.type === "review" ? applyReviewAction(submission, event.action, actor) : submission;
  if (event.type === "review" && revised === submission) return state;
  const submissions = revised === submission ? state.submissions : state.submissions.map((item) => item === submission ? revised : item);
  const action = event.type === "document-view" ? "viewed_document" : reviewAuditActions[event.action.type];
  if (!action) return { ...state, submissions };

  const decided = action === "approved" || action === "rejected";
  let details: AuditEntry["details"] = {};
  if (event.type === "document-view") {
    details = auditDocumentDetails(event.documentKind);
  } else if (decided) {
    details = { reason: revised.decision?.reason, checklist: { ...revised.checklist } };
  } else if (event.action.type === "note") {
    // TODO: Keep note text restricted to authorized staff and exclude sensitive identifiers and document contents.
    details = { note: event.action.text.trim() };
  } else if (action === "claimed" || action === "unassigned" || action === "took_over") {
    details = { previousAssignee: event.members.find(({ id }) => id === submission.assignedTo)?.name ?? null };
  }

  return {
    ...state,
    submissions,
    reviewActivity: { ...state.reviewActivity, [actor.id]: {
      lastActiveAt: event.date,
      reviewsDone: (state.reviewActivity[actor.id]?.reviewsDone ?? 0) + Number(decided),
    } },
    auditEntries: logAction({
      id: `audit-${state.auditEntries.length + 1}`, createdAt: event.date,
      actorId: actor.id, actorName: actor.name, actorRole: actor.role, action,
      targetType: "landlord", targetId: submission.id, targetName: submission.name,
      statusBefore: submission.status, statusAfter: revised.status, details, ip: "192.0.2.20",
    }, state.auditEntries),
  };
}

export function AdminQueueProvider({ children, role }: { children: ReactNode; role: StaffRole }) {
  const [workspace, dispatch] = useReducer(updateWorkspace, { submissions: adminSubmissions, subscriptions: mockSubscriptions, auditEntries: initialAuditEntries, reviewActivity: {} });
  const roster = useSyncExternalStore(subscribeMockTeam, readMockTeam, () => mockAdmins);
  const members = roster.map((member) => {
    const activity = workspace.reviewActivity[member.id];
    if (!activity) return member;
    const lastActiveAt = member.lastActiveAt && member.lastActiveAt > activity.lastActiveAt ? member.lastActiveAt : activity.lastActiveAt;
    return { ...member, lastActiveAt, reviewsDone: member.reviewsDone + activity.reviewsDone };
  });
  const actorId = demoStaff[role].id;
  const user = roster.find(({ id }) => id === actorId) ?? demoStaff[role];
  const [reviewSequence, setReviewSequence] = useState<ReviewSequence | null>(null);
  const updateReview = useCallback((id: string, action: ReviewAction) => {
    dispatch({ type: "review", actor: user, members: roster, id, action, date: "date" in action ? action.date : new Date().toISOString() });
  }, [user, roster]);
  function updateSubscription(id: string, action: SubscriptionAction) {
    if (user.removed || user.status !== "active" || !can(user, "manage_subscriptions")) return false;
    const current = workspace.subscriptions.find((subscription) => subscription.id === id);
    const date = new Date().toISOString();
    if (!current || !applySubscriptionAction(current, action, date)) return false;
    dispatch({ type: "subscription", actor: user, members: roster, id, action, date });
    return true;
  }
  function updateTeam(action: TeamAction) {
    return updateMockTeam((current) => {
      const actor = current.find(({ id }) => id === actorId);
      return actor && !actor.removed ? applyTeamAction(current, actor, action) : current;
    });
  }
  return (
    <AdminQueueContext.Provider value={{
      submissions: workspace.submissions,
      subscriptions: can(user, "view_subscriptions") ? workspace.subscriptions : [],
      auditEntries: workspace.auditEntries,
      members,
      user: members.find(({ id }) => id === actorId) ?? user,
      updateReview,
      updateSubscription,
      reviewSequence,
      setReviewSequence,
      updateTeam,
      viewDocument: (id, documentKind) => dispatch({ type: "document-view", actor: user, members: roster, id, documentKind, date: new Date().toISOString() }),
    }}>
      {children}
    </AdminQueueContext.Provider>
  );
}

export function useAdminQueue() {
  const queue = useContext(AdminQueueContext);
  if (!queue) throw new Error("useAdminQueue must be used inside AdminQueueProvider.");
  return queue;
}
