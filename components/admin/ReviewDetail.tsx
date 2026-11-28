"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { decisionActorName } from "../../lib/admin-audit";
import { checklistLabels, flagLabels, idLabels, proofLabels, reviewDocuments, statusLabels } from "../../lib/admin-labels";
import { checklistItems, type Submission } from "../../lib/admin-placeholder";
import { byLongestWait, completedChecks, decisionDate, formatWaitingDays, isOpenReview, isOwnSubmission, queueHref } from "../../lib/admin-review";
import { can } from "../../lib/admin-roles";
import { Placeholder } from "../Placeholder";
import { DetailCard } from "../ui/DetailCard";
import { DetailField } from "../ui/DetailField";
import { StatusChip } from "../ui/StatusChip";
import { ArchiveIcon, ChatIcon, ListIcon, ShieldCheckIcon, UserIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { ReviewDecisionSummary } from "./ReviewDecisionSummary";
import { ReviewHistory } from "./ReviewHistory";

const confirmationCopy = {
  "take-over": { title: "Take over this review?", submit: "Confirm takeover" },
  approve: { title: "Approve this submission?", submit: "Confirm approval" },
  reject: { title: "Reject this submission?", submit: "Confirm rejection" },
  reopen: { title: "Reopen this case?", submit: "Confirm reopening" },
};
type DialogKind = keyof typeof confirmationCopy | (typeof reviewDocuments)[number]["kind"];

export function ReviewDetail({ id }: { id: string }) {
  const { submissions } = useAdminQueue();
  const item = submissions.find((submission) => submission.id === id);
  return item && <ReviewScreen key={id} submission={item} />;
}

function ReviewScreen({ submission }: { submission: Submission }) {
  const { submissions, members, auditEntries, user, updateReview, viewDocument, reviewSequence, setReviewSequence } = useAdminQueue();
  const query = useSearchParams().toString();
  const { id, status, assignedTo, decision } = submission;
  const [sequence] = useState(() => reviewSequence?.ids.includes(id) ? reviewSequence : {
    status,
    ids: submissions.filter((item) => item.status === status).sort(byLongestWait).map((item) => item.id),
  });
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [dialogKind, setDialogKind] = useState<DialogKind | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const open = isOpenReview(submission);
  const assignee = members.find((member) => member.id === assignedTo);
  const ownSubmission = isOwnSubmission(submission, user);
  const heldBySomeoneElse = open && !ownSubmission && assignee && assignee.id !== user.id;
  const canEdit = open && !ownSubmission && assignedTo === user.id;
  const canReopen = Boolean(decision) && !open && !ownSubmission && can(user, "reopen_cases");
  const checked = completedChecks(submission);

  const position = sequence.ids.indexOf(id);
  const previous = sequence.ids[position - 1];
  const next = sequence.ids[position + 1];

  function continueSequence() {
    setReviewSequence(sequence);
  }

  useEffect(() => {
    if (!ownSubmission && status === "pending" && (!assignedTo || assignedTo === user.id)) updateReview(id, { type: "assign" });
  }, [assignedTo, id, ownSubmission, status, updateReview, user.id]);

  useEffect(() => {
    if (dialogKind && !dialog.current?.open) dialog.current?.showModal();
  }, [dialogKind]);

  function showDialog(kind: DialogKind) {
    setReason("");
    setDialogKind(kind);
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (dialogKind === "take-over" && heldBySomeoneElse) updateReview(id, { type: "take-over" });
    if (dialogKind === "approve" && canEdit && checked === checklistItems.length) updateReview(id, { type: "approve", date: new Date().toISOString() });
    if (dialogKind === "reject" && canEdit && reason.trim()) updateReview(id, { type: "reject", reason, date: new Date().toISOString() });
    if (dialogKind === "reopen" && canReopen) updateReview(id, { type: "reopen", date: new Date().toISOString() });
    dialog.current?.close();
  }

  const document = reviewDocuments.find(({ kind }) => kind === dialogKind);
  const confirmation = dialogKind && dialogKind !== "id" && dialogKind !== "proof" ? confirmationCopy[dialogKind] : null;

  return (
    <main className="admin-review-detail">
      <header className="admin-review-detail-heading">
        <div className="admin-review-detail-nav">
          <Link className="admin-text-link" href={queueHref(query)}>Back to queue</Link>
          <nav aria-label={`${statusLabels[sequence.status]} submissions`}>
            {previous ? <Link className="button button-outline" href={queueHref(query, previous)} onNavigate={continueSequence}>Previous</Link> : <button className="button button-outline" type="button" disabled>Previous</button>}
            {next ? <Link className="button button-outline" href={queueHref(query, next)} onNavigate={continueSequence}>Next</Link> : <button className="button button-outline" type="button" disabled>Next</button>}
          </nav>
        </div>
        <div className="admin-review-person">
          <h1>{submission.name}</h1>
          <StatusChip status={status} label={statusLabels[status]} />
        </div>
        {decision && <ReviewDecisionSummary submission={submission} />}
        {submission.flags.length > 0 && <div className="admin-card-chips">{submission.flags.map((flag) => <span className="admin-chip admin-chip-flag" key={flag}>{flagLabels[flag]}</span>)}</div>}
      </header>

      {open && ownSubmission && <p className="verification-banner">You cannot review your own submission.</p>}

      {heldBySomeoneElse && (
        <div className="verification-banner admin-review-banner">
          <span>Being reviewed by {assignee.name}</span>
          <button type="button" className="button button-outline" onClick={() => showDialog("take-over")}>Take over</button>
        </div>
      )}

      <div className="admin-review-detail-grid">
        <div className="admin-review-detail-column">
          <DetailCard icon={<UserIcon />} title="Submission">
            <div className="admin-detail-fields">
              <DetailField label="Email" value={submission.email} />
              <DetailField label="Phone" value={submission.phone} />
              <DetailField label="Assignee" value={assignee?.name ?? "Unassigned"} />
              <DetailField label="Submitted" value={formatWaitingDays(submission.waitingDays)} />
            </div>
          </DetailCard>
          {can(user, "view_documents") && <DetailCard icon={<ArchiveIcon />} title="Documents">
            {reviewDocuments.map(({ kind, label }) => (
              <div className="admin-document-row" key={kind}>
                <DetailField label={label} value={kind === "id" ? idLabels[submission.idType] : proofLabels[submission.proofType]} />
                <button className="button button-outline" type="button" onClick={() => {
                  viewDocument(id, kind);
                  showDialog(kind);
                }}>View <span className="sr-only">{label}</span></button>
              </div>
            ))}
          </DetailCard>}
          <DetailCard icon={<ChatIcon />} title="Notes">
            {submission.notes.length > 0 ? (
              <ul className="admin-notes">{submission.notes.map((text, index) => <li key={index}>{text}</li>)}</ul>
            ) : <p className="admin-muted">No notes yet.</p>}
            {canEdit && (
              <form className="admin-note-form" onSubmit={(event) => {
                event.preventDefault();
                if (!note.trim()) return;
                updateReview(id, { type: "note", text: note });
                setNote("");
              }}>
                <label htmlFor="admin-review-note">Internal note</label>
                <textarea id="admin-review-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
                <button type="submit" className="button button-outline" disabled={!note.trim()}>Add note</button>
              </form>
            )}
          </DetailCard>
        </div>
        <div className="admin-review-detail-column">
          <DetailCard icon={<ListIcon />} title="Review checklist" action={<span className="admin-muted">{checked}/{checklistItems.length}</span>}>
            <fieldset className="admin-checklist" disabled={!canEdit}>
              <legend className="sr-only">Review checklist</legend>
              {checklistItems.map((item) => (
                <label key={item}>
                  <input type="checkbox" checked={submission.checklist[item]} onChange={(event) => updateReview(id, { type: "check", item, checked: event.target.checked })} />
                  {checklistLabels[item]}
                </label>
              ))}
            </fieldset>
          </DetailCard>
          <DetailCard icon={<ShieldCheckIcon />} title="Decision" action={canReopen && (
            <button className="button button-outline" type="button" onClick={() => showDialog("reopen")}>Reopen case</button>
          )}>
            {decision ? (
              <div className="admin-detail-fields">
                <DetailField label="Decision" value={statusLabels[status]} />
                <DetailField label="Reviewed by" value={decisionActorName(submission, auditEntries, members)} />
                <DetailField label="Decision date" value={decisionDate(decision.date)} />
                {decision.reason && <DetailField label="Rejection reason" value={decision.reason} />}
              </div>
            ) : (
              <>
                <p className="admin-muted">Complete all five checklist items to approve.</p>
                <div className="admin-decision-actions">
                  <button type="button" className="button button-dark" disabled={!canEdit || checked < checklistItems.length} onClick={() => showDialog("approve")}>Approve</button>
                  <button type="button" className="button button-outline admin-danger-button" disabled={!canEdit} onClick={() => showDialog("reject")}>Reject</button>
                </div>
              </>
            )}
          </DetailCard>
          {can(user, "review_landlords") && <ReviewHistory submissionId={id} />}
        </div>
      </div>

      <dialog ref={dialog} className="admin-review-dialog" aria-labelledby="admin-review-dialog-title" onClose={() => setDialogKind(null)}>
        <h2 id="admin-review-dialog-title">{document?.label ?? confirmation?.title}</h2>
        {document ? (
          <>
            <div className="admin-document-preview"><Placeholder tone="sand" ratio="16 / 10" /></div>
            <p className="admin-muted">Placeholder document preview</p>
            <form method="dialog"><button type="submit" className="button button-outline">Close</button></form>
          </>
        ) : confirmation && (
          <form className="admin-note-form" onSubmit={confirm}>
            {dialogKind === "take-over" && <p className="admin-muted">The review will be reassigned from {assignee?.name} to you.</p>}
            {dialogKind === "approve" && <p className="admin-muted">This will mark {submission.name}’s submission as approved.</p>}
            {dialogKind === "reopen" && <p className="admin-muted">This will move {submission.name} back to review and reset the checklist.</p>}
            {dialogKind === "reject" && <label>Rejection reason<textarea required rows={4} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
            <div className="admin-decision-actions">
              <button type="button" className="button button-outline" onClick={() => dialog.current?.close()}>Cancel</button>
              <button type="submit" className="button button-dark" disabled={dialogKind === "reject" && !reason.trim()}>
                {confirmation.submit}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </main>
  );
}
