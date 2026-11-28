"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { ReviewStatus } from "../../lib/admin-labels";
import { adminSubmissions, type Submission } from "../../lib/admin-placeholder";
import { applyReviewAction, type ReviewAction } from "../../lib/admin-review";

type ReviewSequence = { status: ReviewStatus; ids: string[] };

const AdminQueueContext = createContext<{
  submissions: Submission[];
  updateReview: (id: string, action: ReviewAction) => void;
  reviewSequence: ReviewSequence | null;
  setReviewSequence: (sequence: ReviewSequence | null) => void;
} | null>(null);

export function AdminQueueProvider({ children }: { children: ReactNode }) {
  const [submissions, setSubmissions] = useState(adminSubmissions);
  const [reviewSequence, setReviewSequence] = useState<ReviewSequence | null>(null);
  const updateReview = useCallback((id: string, action: ReviewAction) => {
    // TODO: Write an audit log entry on the server for assign, unassign, take over, approve, and reject.
    setSubmissions((current) => current.map((submission) => submission.id === id ? applyReviewAction(submission, action) : submission));
  }, []);
  return <AdminQueueContext.Provider value={{ submissions, updateReview, reviewSequence, setReviewSequence }}>{children}</AdminQueueContext.Provider>;
}

export function useAdminQueue() {
  const queue = useContext(AdminQueueContext);
  if (!queue) throw new Error("useAdminQueue must be used inside AdminQueueProvider.");
  return queue;
}
