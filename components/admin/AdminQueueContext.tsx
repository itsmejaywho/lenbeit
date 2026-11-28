"use client";

import { createContext, useCallback, useContext, useReducer, useState, type ReactNode } from "react";
import { auditDocumentDetails, initialAuditEntries, logAction, type AuditAction, type AuditEntry, type DocumentKind } from "../../lib/admin-audit";
import type { ReviewStatus } from "../../lib/admin-labels";
import { adminSubmissions, demoStaff, mockAdmins, type Submission, type TeamMember } from "../../lib/admin-placeholder";
import { applyReviewAction, type ReviewAction } from "../../lib/admin-review";
import { can, type StaffRole } from "../../lib/admin-roles";
import { applyTeamAction, type TeamAction } from "../../lib/admin-team";

type ReviewSequence = { status: ReviewStatus; ids: string[] };
type Workspace = { submissions: Submission[]; members: TeamMember[]; auditEntries: readonly AuditEntry[] };
type WorkspaceAction = { actorId: string } & (
  | { type: "review"; id: string; action: ReviewAction; date: string }
  | { type: "team"; action: TeamAction }
  | { type: "document-view"; id: string; documentKind: DocumentKind; date: string }
);

const reviewAuditActions: Partial<Record<ReviewAction["type"], AuditAction>> = {
  assign: "claimed", unassign: "unassigned", "take-over": "took_over", note: "note_added",
  approve: "approved", reject: "rejected", reopen: "reopened",
};

const AdminQueueContext = createContext<Workspace & {
  user: TeamMember;
  updateTeam: (action: TeamAction) => void;
  viewDocument: (id: string, kind: DocumentKind) => void;
  updateReview: (id: string, action: ReviewAction) => void;
  reviewSequence: ReviewSequence | null;
  setReviewSequence: (sequence: ReviewSequence | null) => void;
} | null>(null);

function updateWorkspace(state: Workspace, event: WorkspaceAction): Workspace {
  const actor = state.members.find(({ id }) => id === event.actorId);
  if (!actor || actor.status !== "active" || actor.removed) return state;
  if (event.type === "team") {
    return { ...state, members: applyTeamAction(state.members, actor, event.action) };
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
    details = { previousAssignee: state.members.find(({ id }) => id === submission.assignedTo)?.name ?? null };
  }

  return {
    submissions,
    members: state.members.map((member) => member === actor
      ? { ...member, lastActiveAt: event.date, reviewsDone: member.reviewsDone + Number(decided) } : member),
    auditEntries: logAction({
      id: `audit-${state.auditEntries.length + 1}`, createdAt: event.date,
      actorId: actor.id, actorName: actor.name, actorRole: actor.role, action,
      targetType: "landlord", targetId: submission.id, targetName: submission.name,
      statusBefore: submission.status, statusAfter: revised.status, details, ip: "192.0.2.20",
    }, state.auditEntries),
  };
}

export function AdminQueueProvider({ children, role }: { children: ReactNode; role: StaffRole }) {
  const [workspace, dispatch] = useReducer(updateWorkspace, { submissions: adminSubmissions, members: mockAdmins, auditEntries: initialAuditEntries });
  const actorId = demoStaff[role].id;
  const user = workspace.members.find(({ id }) => id === actorId) ?? demoStaff[role];
  const [reviewSequence, setReviewSequence] = useState<ReviewSequence | null>(null);
  const updateReview = useCallback((id: string, action: ReviewAction) => {
    dispatch({ type: "review", actorId, id, action, date: "date" in action ? action.date : new Date().toISOString() });
  }, [actorId]);
  return (
    <AdminQueueContext.Provider value={{
      ...workspace,
      user,
      updateReview,
      reviewSequence,
      setReviewSequence,
      updateTeam: (action) => dispatch({ type: "team", actorId, action }),
      viewDocument: (id, documentKind) => dispatch({ type: "document-view", actorId, id, documentKind, date: new Date().toISOString() }),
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
