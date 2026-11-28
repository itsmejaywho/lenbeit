"use client";

import { decisionActorName } from "../../lib/admin-audit";
import { reviewDecisionSummary } from "../../lib/admin-labels";
import type { Submission } from "../../lib/admin-placeholder";
import { decisionDate } from "../../lib/admin-review";
import { useAdminQueue } from "./AdminQueueContext";

export function ReviewDecisionSummary({ submission, compact = false }: { submission: Submission; compact?: boolean }) {
  const { auditEntries, members } = useAdminQueue();
  if (!submission.decision) return null;
  const reviewer = decisionActorName(submission, auditEntries, members) ?? "Unknown reviewer";
  return <p className="admin-card-decision">{reviewDecisionSummary(submission.status, reviewer, decisionDate(submission.decision.date, compact), compact)}</p>;
}
