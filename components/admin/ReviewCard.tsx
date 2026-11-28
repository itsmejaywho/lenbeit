"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { flagLabels, idLabels, proofLabels, reviewDocuments, statusLabels } from "../../lib/admin-labels";
import { checklistItems, type Submission } from "../../lib/admin-placeholder";
import { completedChecks, decisionDate, formatWaitingDays, isOwnSubmission, queueHref } from "../../lib/admin-review";
import { Dropdown, type DropdownItem } from "../ui/Dropdown";
import { ArchiveIcon, ChatIcon, ClockIcon, MoreIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";

export type ReviewCardOptions = { flags: boolean; waiting: boolean; checklist: boolean };

export function ReviewCard({ submission, query, options, notify }: {
  submission: Submission;
  query: string;
  options: ReviewCardOptions;
  notify: (message: string, submissionId?: string) => void;
}) {
  const router = useRouter();
  const { members, user, updateReview } = useAdminQueue();
  const href = queueHref(query, submission.id);
  const assignee = members.find(({ id }) => id === submission.assignedTo);
  const checked = completedChecks(submission);
  const items: DropdownItem[] = [{ id: "open", label: "Open review", onSelect: () => router.push(href) }];

  if (submission.status === "pending" && !submission.assignedTo && !isOwnSubmission(submission, user)) {
    items.push({ id: "assign", label: "Assign to me", onSelect: () => {
      updateReview(submission.id, { type: "assign" });
      notify(`${submission.name} assigned to you.`, submission.id);
    } });
  } else if (submission.status === "in-review" && submission.assignedTo === user.id && !isOwnSubmission(submission, user)) {
    items.push({ id: "unassign", label: "Unassign", onSelect: () => {
      updateReview(submission.id, { type: "unassign" });
      notify(`${submission.name} returned to ${statusLabels.pending}.`, submission.id);
    } });
  }

  items.push({ id: "copy", label: "Copy link", onSelect: async () => {
    try {
      await navigator.clipboard.writeText(new URL(queueHref("", submission.id), window.location.origin).href);
      notify("Review link copied.");
    } catch {
      notify("Couldn’t copy the review link.");
    }
  } });

  return (
    <li className="admin-review-card">
      <Link className="admin-review-card-link" id={`review-card-${submission.id}`} href={href} aria-labelledby={`name-${submission.id}`} draggable={false}>
        <div className="admin-card-chips">
          <span className="admin-chip admin-chip-id">{idLabels[submission.idType]}</span>
          <span className="admin-chip">{proofLabels[submission.proofType]}</span>
          {options.flags && submission.flags.map((flag) => <span className="admin-chip admin-chip-flag" key={flag}>{flagLabels[flag]}</span>)}
        </div>
        <h3 id={`name-${submission.id}`}>{submission.name}</h3>
        <p className="admin-card-description">
          <span>Submitted {formatWaitingDays(submission.waitingDays)}</span>
          <span> · Proof: {proofLabels[submission.proofType]}</span>
        </p>
        {options.checklist && (
          <div className="admin-card-progress">
            <span>Checklist</span><span>{checked}/{checklistItems.length}</span>
            <progress aria-label="Checklist progress" value={checked} max={checklistItems.length} />
          </div>
        )}
        {submission.decision && <p className="admin-card-decision">{decisionDate(submission.decision.date)} · {members.find(({ id }) => id === submission.decision?.reviewer)?.name}</p>}
        <div className="admin-card-footer">
          <span className={`admin-initial${assignee ? "" : " admin-initial-empty"}`} title={assignee?.name ?? "Unassigned"}>
            <span className="sr-only">{assignee?.name ?? "Unassigned"}</span><span aria-hidden="true">{assignee?.initials}</span>
          </span>
          <span className="admin-card-counter" title="Documents"><ArchiveIcon /><span className="sr-only">Documents </span>{reviewDocuments.length}</span>
          <span className="admin-card-counter" title="Notes"><ChatIcon /><span className="sr-only">Notes </span>{submission.notesCount}</span>
          {options.waiting && <span className="admin-card-counter" title="Waiting time"><ClockIcon /><span className="sr-only">Waiting time </span>{submission.waitingDays}d</span>}
        </div>
      </Link>
      <Dropdown className="admin-card-menu" items={items} trigger={<MoreIcon />} variant="icon" placement="bottom-end" aria-label={`Actions for ${submission.name}`} palette />
    </li>
  );
}
