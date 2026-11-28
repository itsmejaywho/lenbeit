"use client";

import { createContext, useCallback, useContext, useReducer, useState, type ReactNode } from "react";
import type { ReviewStatus } from "../../lib/admin-labels";
import { adminSubmissions, demoStaff, mockAdmins, type Submission, type TeamMember } from "../../lib/admin-placeholder";
import { applyReviewAction, type ReviewAction } from "../../lib/admin-review";
import { can, type StaffRole } from "../../lib/admin-roles";
import { applyTeamAction, recordStaffActivity, type TeamAction } from "../../lib/admin-team";

type ReviewSequence = { status: ReviewStatus; ids: string[] };
type Workspace = { submissions: Submission[]; members: TeamMember[] };
type WorkspaceAction = { actorId: string } & (
  | { type: "review"; id: string; action: ReviewAction }
  | { type: "team"; action: TeamAction }
  | { type: "document-view"; id: string; label: string; date: string }
);

const AdminQueueContext = createContext<{
  submissions: Submission[];
  members: TeamMember[];
  user: TeamMember;
  updateTeam: (action: TeamAction) => void;
  viewDocument: (id: string, label: string) => void;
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
  if (event.type === "document-view") {
    if (!can(actor, "view_documents")) return state;
    // TODO: Authorize document access on the server and audit every document view.
    const entry = { description: `Viewed ${event.label.toLowerCase()} for ${submission.name}`, date: event.date };
    return { ...state, members: state.members.map((member) => member === actor ? recordStaffActivity(member, entry) : member) };
  }

  const revised = applyReviewAction(submission, event.action, actor);
  if (revised === submission) return state;
  const submissions = state.submissions.map((item) => item === submission ? revised : item);
  const { action } = event;
  // TODO: Write an audit log entry on the server for assign, unassign, take over, reopen, approve, and reject.
  if (action.type === "approve" || action.type === "reject" || action.type === "reopen") {
    const verb = action.type === "approve" ? "Approved" : action.type === "reject" ? "Rejected" : "Reopened";
    const entry = { description: `${verb} ${submission.name}`, date: action.date };
    return { submissions, members: state.members.map((member) => member === actor ? recordStaffActivity(member, entry, action.type !== "reopen") : member) };
  }
  return { ...state, submissions };
}

export function AdminQueueProvider({ children, role }: { children: ReactNode; role: StaffRole }) {
  const [workspace, dispatch] = useReducer(updateWorkspace, { submissions: adminSubmissions, members: mockAdmins });
  const actorId = demoStaff[role].id;
  const user = workspace.members.find(({ id }) => id === actorId) ?? demoStaff[role];
  const [reviewSequence, setReviewSequence] = useState<ReviewSequence | null>(null);
  const updateReview = useCallback((id: string, action: ReviewAction) => {
    dispatch({ type: "review", actorId, id, action });
  }, [actorId]);
  return (
    <AdminQueueContext.Provider value={{
      ...workspace,
      user,
      updateReview,
      reviewSequence,
      setReviewSequence,
      updateTeam: (action) => dispatch({ type: "team", actorId, action }),
      viewDocument: (id, label) => dispatch({ type: "document-view", actorId, id, label, date: new Date().toISOString() }),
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
