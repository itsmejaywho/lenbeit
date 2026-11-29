"use client";

import { useId, useState } from "react";
import type { AuditEntry, SubscriptionAuditField, SubscriptionAuditValue } from "../../lib/admin-audit";
import { auditDetailLabel, auditDetailsCopy, auditDocumentLabel, auditSentence, checklistLabels, subscriptionAuditFieldLabels, subscriptionAuditTimingLabels } from "../../lib/admin-labels";
import { checklistItems, type Submission } from "../../lib/admin-placeholder";
import { can } from "../../lib/admin-roles";
import { billingCycleLabels, formatSubscriptionDate, formatSubscriptionMoney, subscriptionPlanLabels, subscriptionStatusLabels } from "../../lib/admin-subscription-labels";
import { CheckIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";

function AuditChecklist({ checklist, incompleteOnly = false }: { checklist: Readonly<Submission["checklist"]>; incompleteOnly?: boolean }) {
  const items = checklistItems.filter((item) => !incompleteOnly || !checklist[item]);
  if (!items.length) return null;
  return (
    <ul className="audit-details-checklist">
      {items.map((item) => (
        <li key={item}>
          {checklist[item] ? <CheckIcon /> : <span className="audit-details-unchecked" aria-hidden="true" />}
          <span>{checklistLabels[item]} · {checklist[item] ? auditDetailsCopy.checked : auditDetailsCopy.notChecked}</span>
        </li>
      ))}
    </ul>
  );
}

function AuditNote({ text }: { text: string }) {
  const [full, setFull] = useState(false);
  const noteId = useId();
  const shortened = text.length > 200;
  return (
    <>
      <p><strong>{auditDetailsCopy.internalNote}</strong></p>
      <p id={noteId} className="audit-details-note">{shortened && !full ? `${text.slice(0, 200).trimEnd()}…` : text}</p>
      {shortened && <button className="admin-text-link audit-details-note-link" type="button" aria-controls={noteId} aria-expanded={full}
        onClick={() => setFull(!full)}>{full ? auditDetailsCopy.showLess : auditDetailsCopy.showFullNote}</button>}
    </>
  );
}

function subscriptionAuditValue(field: SubscriptionAuditField, value: SubscriptionAuditValue) {
  if (value === null || value === "") return "None";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return formatSubscriptionMoney(value);
  if (field === "plan" || field === "pendingPlan") return subscriptionPlanLabels[value as keyof typeof subscriptionPlanLabels] ?? value;
  if (field === "billingCycle") return billingCycleLabels[value as keyof typeof billingCycleLabels] ?? value;
  if (field === "status") return subscriptionStatusLabels[value as keyof typeof subscriptionStatusLabels] ?? value;
  if (field === "currentPeriodEnd" || field === "nextBillingAt") return formatSubscriptionDate(value);
  return value;
}

function SubscriptionAuditDetails({ details }: { details: AuditEntry["details"] }) {
  const { subscription, reason, note } = details;
  if (!subscription) return null;
  const { effective, months, changes } = subscription;
  return <>
    {reason && <p><strong>{auditDetailsCopy.reason}</strong> {reason}</p>}
    {effective && <p><strong>Effective</strong> {subscriptionAuditTimingLabels[effective]}</p>}
    {months && <p><strong>Free time</strong> {months} {months === 1 ? "month" : "months"}</p>}
    {changes.map(({ field, before, after }) => (
      <p key={field} className={field === "notes" ? "audit-details-note" : undefined}>
        <strong>{subscriptionAuditFieldLabels[field]}</strong>{" "}
        {before === after ? subscriptionAuditValue(field, after) : <>
          From {subscriptionAuditValue(field, before)} to {subscriptionAuditValue(field, after)}
        </>}
      </p>
    ))}
    {note && <AuditNote text={note} />}
  </>;
}

function detailContent(entry: AuditEntry, canViewNotes: boolean) {
  const { action, details } = entry;
  if (details.subscription) return canViewNotes ? <SubscriptionAuditDetails details={details} /> : null;
  switch (action) {
    case "approved":
      return details.checklist ? <AuditChecklist checklist={details.checklist} /> : null;
    case "rejected": {
      const checklist = details.checklist;
      const incomplete = checklist && checklistItems.some((item) => !checklist[item]);
      const explanation = details.explanation !== details.reason ? details.explanation : undefined;
      if (!explanation && !incomplete) return null;
      return <>
        {details.reason && <p><strong>{auditDetailsCopy.reason}</strong> {details.reason}</p>}
        {explanation && <p>{explanation}</p>}
        {checklist && incomplete && <>
          <p><strong>{auditDetailsCopy.incompleteChecklist}</strong></p>
          <AuditChecklist checklist={checklist} incompleteOnly />
        </>}
      </>;
    }
    case "viewed_document":
      return details.fileName || details.fileSize ? (
        <p><strong>{auditDetailsCopy.document}</strong> {[auditDocumentLabel(entry), details.fileName, details.fileSize].filter(Boolean).join(" · ")}</p>
      ) : null;
    case "note_added":
      return canViewNotes && details.note ? <AuditNote text={details.note} /> : null;
    case "claimed":
    case "unassigned":
    case "took_over":
      if (details.previousAssignee === undefined) return null;
      return <p>{details.previousAssignee ? auditDetailsCopy.previouslyAssignedTo(details.previousAssignee) : auditDetailsCopy.wasUnassigned}</p>;
    case "submitted":
    case "reopened":
      return <p>{auditSentence(entry)}</p>;
  }
}

export function AuditDetails({ entry, compact = false }: { entry: AuditEntry; compact?: boolean }) {
  const { user } = useAdminQueue();
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const summary = auditDetailLabel(entry);
  const content = detailContent(entry, can(user, "view_audit_log"));

  return (
    <div className={`audit-details${compact ? " audit-details-compact" : ""}`}>
      {content ? <>
        <button type="button" className="audit-details-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(!expanded)}>
          <span className="audit-details-arrow" aria-hidden="true" />
          <span className="audit-details-summary" title={summary}>{summary}</span>
        </button>
        <div id={panelId} className="audit-details-panel" hidden={!expanded}>{content}</div>
      </> : <span className="audit-details-summary" title={summary}>{summary}</span>}
    </div>
  );
}
