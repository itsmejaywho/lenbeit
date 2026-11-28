import { adminQueuePath } from "./admin-labels";
import { checklistItems, type ChecklistItem, type Submission, type TeamMember } from "./admin-placeholder";
import { can } from "./admin-roles";

export type ReviewAction =
  | { type: "assign" | "unassign" | "take-over" }
  | { type: "check"; item: ChecklistItem; checked: boolean }
  | { type: "note"; text: string }
  | { type: "approve"; date: string }
  | { type: "reject"; date: string; reason: string }
  | { type: "reopen"; date: string };

export function isOpenReview(submission: Submission) {
  return submission.status === "pending" || submission.status === "in-review";
}

export function completedChecks(submission: Submission) {
  return checklistItems.filter((item) => submission.checklist[item]).length;
}

export function isOwnSubmission(submission: Submission, actor: TeamMember) {
  return submission.email.toLowerCase() === actor.email.toLowerCase();
}

export function applyReviewAction(submission: Submission, action: ReviewAction, actor: TeamMember): Submission {
  // TODO: Validate transitions on the server. Only pending or in-review submissions can be decided,
  // and only the assignee or an admin override can decide them. Block reviewers from reviewing their own account.
  if (actor.status !== "active" || !can(actor, "review_landlords") || isOwnSubmission(submission, actor)) return submission;
  if (action.type === "reopen" && submission.decision && !isOpenReview(submission) && can(actor, "reopen_cases")) {
    const checklist = { ...submission.checklist };
    for (const item of checklistItems) checklist[item] = false;
    return { ...submission, status: "in-review", assignedTo: actor.id, decision: undefined, checklist };
  }
  if (!isOpenReview(submission)) return submission;
  const isMine = submission.assignedTo === actor.id;
  // TODO: Store assignedTo with a claim timestamp and expiry, and return abandoned claims to Pending.
  if (action.type === "assign" && submission.status === "pending" && (!submission.assignedTo || isMine)) {
    return { ...submission, status: "in-review", assignedTo: actor.id };
  }
  if (action.type === "take-over" && submission.assignedTo && !isMine) {
    return { ...submission, status: "in-review", assignedTo: actor.id };
  }
  if (!isMine) return submission;
  if (action.type === "unassign") return { ...submission, status: "pending", assignedTo: null };
  if (action.type === "check") return { ...submission, checklist: { ...submission.checklist, [action.item]: action.checked } };
  if (action.type === "note" && action.text.trim()) {
    const notes = [...submission.notes, action.text.trim()];
    return { ...submission, notes, notesCount: notes.length };
  }
  if (action.type === "approve" && completedChecks(submission) === checklistItems.length) {
    return { ...submission, status: "approved", decision: { date: action.date, reviewer: actor.id } };
  }
  if (action.type === "reject" && action.reason.trim()) {
    return { ...submission, status: "rejected", decision: { date: action.date, reviewer: actor.id, reason: action.reason.trim() } };
  }
  return submission;
}

export function byLongestWait(a: Submission, b: Submission) {
  return b.waitingDays - a.waitingDays;
}

export function formatWaitingDays(days: number) {
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

export function decisionDate(date: string, compact = false) {
  return new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: compact ? undefined : "numeric" }).format(new Date(date));
}

export function queueHref(query: string, submissionId?: string) {
  const path = submissionId ? `${adminQueuePath}/${submissionId}` : adminQueuePath;
  return query ? `${path}?${query}` : path;
}
