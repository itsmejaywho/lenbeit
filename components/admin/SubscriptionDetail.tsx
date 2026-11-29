"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { adminQueuePath } from "../../lib/admin-labels";
import {
  billingCycleLabels,
  billingPeriodLabels,
  formatSubscriptionDate,
  formatSubscriptionMoney,
  formatSubscriptionRate,
  subscriptionPaymentStatusLabels,
  subscriptionPlanLabels,
  subscriptionStatusLabels,
} from "../../lib/admin-subscription-labels";
import {
  canCancelSubscription,
  canChangeSubscription,
  canGrantSubscriptionTime,
  type SubscriptionAction,
} from "../../lib/admin-subscription-actions";
import { nearLimitRatio } from "../../lib/admin-subscription-summary";
import {
  effectiveSubscriptionPlan,
  subscriptionPlans,
  type AdminSubscription,
  type PlanId,
  type SubscriptionStatus,
} from "../../lib/admin-subscriptions-placeholder";
import { useFormField } from "../../lib/useFormField";
import { DetailField } from "../ui/DetailField";
import { Dropdown } from "../ui/Dropdown";
import { StatusChip } from "../ui/StatusChip";
import { WorkspaceDetailRow } from "../ui/WorkspaceDetailRow";
import { BoxIcon, CreditCardIcon, EditIcon, TagIcon } from "../ui/icons";

const maxNoteLength = 500;
const allowanceOptions = [1, 2, 3].map((months) => ({ id: String(months), label: `${months} ${months === 1 ? "month" : "months"}` }));
const cancellationOptions = ["At the landlord’s request", "Billing issue", "No longer needed", "Other"].map((label) => ({ id: label, label }));
const planOptions = (Object.keys(subscriptionPlanLabels) as PlanId[]).map((id) => ({ id, label: subscriptionPlanLabels[id] }));
const limitError = (value: string) => value.length > maxNoteLength ? "Use 500 characters or fewer." : null;
const reasonError = (value: string) => !value.trim() ? "Enter a reason." : limitError(value);

type DialogKind = Exclude<SubscriptionAction["type"], "save-note">;
type DetailRow = "plan" | "usage" | "payments" | "notes";
type UpdateSubscription = (action: SubscriptionAction) => boolean | void;

const dialogCopy = {
  "change-plan": { title: "Change plan", confirm: "Confirm plan change", choiceLabel: "New plan", choiceError: "Choose a plan." },
  "grant-time": { title: "Grant free time", confirm: "Confirm free time", choiceLabel: "Free time", choiceError: "Choose how much free time to grant." },
  cancel: { title: "Cancel subscription", confirm: "Confirm cancellation", choiceLabel: "Reason", choiceError: "Choose a reason." },
} satisfies Record<DialogKind, { title: string; confirm: string; choiceLabel: string; choiceError: string }>;

export function SubscriptionAvatar({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/u).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();
  return <span className="subscription-avatar" aria-hidden="true">{initials}</span>;
}

export function SubscriptionPlanChip({ plan }: { plan: PlanId }) {
  return <span className={`subscription-plan-chip is-${plan}`}>{subscriptionPlanLabels[plan]}</span>;
}

export function SubscriptionStatusChip({ status }: { status: SubscriptionStatus }) {
  return <span className="subscription-status"><StatusChip status={status} label={subscriptionStatusLabels[status]} /></span>;
}

export function SubscriptionUsage({ used, limit, unit }: { used: number; limit: number; unit: "rooms" | "listings" }) {
  const nearLimit = used / limit >= nearLimitRatio;
  return (
    <span className={`subscription-usage${nearLimit ? " is-near-limit" : ""}`}>
      <span className="subscription-usage-label"><span>{used} of {limit} {unit}</span>{nearLimit && <strong>Near limit</strong>}</span>
      <progress aria-label={`${used} of ${limit} ${unit} used`} value={Math.min(used, limit)} max={limit} />
    </span>
  );
}

function elapsedMonths(from: string, to: string) {
  const start = new Date(from);
  const end = new Date(to);
  const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  return Math.max(0, months - Number(end.getUTCDate() < start.getUTCDate()));
}

export function keepSubscriptionDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  const dialog = event.currentTarget;
  if (event.key !== "Tab" || event.defaultPrevented || !(event.target instanceof HTMLElement) || event.target.closest("dialog") !== dialog) return;
  const focusable = [...dialog.querySelectorAll<HTMLElement>(
    "a[href], button:not(:disabled), textarea:not(:disabled), input:not(:disabled)",
  )].filter((element) => element.closest("dialog") === dialog && element.tabIndex >= 0 && element.getClientRects().length > 0);
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

function SubscriptionActionDialog({ kind, subscription, onAction, onClose }: {
  kind: DialogKind;
  subscription: AdminSubscription;
  onAction: UpdateSubscription;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const copy = dialogCopy[kind];
  const [failure, setFailure] = useState("");
  const choice = useFormField((value) => value ? null : copy.choiceError, kind === "grant-time" ? "1" : "");
  const timing = useFormField((value) => value ? null : "Choose when this should take effect.");
  const reason = useFormField(reasonError);
  const note = useFormField(limitError);
  const plan = planOptions.find(({ id }) => id === choice.value);
  const needsTiming = kind !== "grant-time";
  const timingOptions = kind === "cancel"
    ? [{ id: "period-end", label: "Cancel at period end", unavailable: subscription.cancelAtPeriodEnd }, { id: "now", label: "Cancel now" }]
    : [{ id: "now", label: "Now" }, { id: "next-period", label: "Next period" }];
  const options = kind === "change-plan" ? planOptions.filter(({ id }) => id !== subscription.plan)
    : kind === "grant-time" ? allowanceOptions : cancellationOptions;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure("");
    const invalidChoice = choice.validateForSubmit();
    const invalidTiming = needsTiming && timing.validateForSubmit();
    const invalidReason = kind !== "cancel" && reason.validateForSubmit();
    const invalidNote = kind === "cancel" && note.validateForSubmit();
    const firstTiming = timingOptions.find(({ unavailable }) => !unavailable);
    const firstInvalid = invalidChoice ? "choice" : invalidTiming ? `timing-${firstTiming?.id}` : invalidReason ? "reason" : invalidNote ? "note" : null;
    if (firstInvalid) {
      document.getElementById(`${id}-${firstInvalid}`)?.focus();
      return;
    }

    let action: SubscriptionAction;
    switch (kind) {
      case "change-plan":
        if (!plan) return;
        action = { type: kind, plan: plan.id, effective: timing.value === "now" ? "now" : "next-period", reason: reason.value.trim() };
        break;
      case "grant-time":
        action = { type: kind, months: Number(choice.value), reason: reason.value.trim() };
        break;
      case "cancel":
        action = { type: kind, effective: timing.value === "now" ? "now" : "period-end", reason: choice.value, note: note.value.trim() };
        break;
    }
    if (onAction(action) === false) {
      setFailure("This change is unavailable for the current subscription.");
      return;
    }
    dialog.current?.close();
  }

  let effect: string;
  if (kind === "change-plan") {
    const selected = plan && subscriptionPlans[plan.id];
    const when = timing.value === "now" ? " immediately" : timing.value === "next-period" ? " at the start of the next billing period" : "";
    if (plan && selected) {
      const monthly = subscription.billingCycle === "monthly";
      const price = formatSubscriptionMoney(monthly ? selected.monthlyPrice : selected.yearlyPrice);
      effect = `${plan.label} replaces ${subscriptionPlanLabels[subscription.plan]}${when}. It costs ${price} per ${billingPeriodLabels[subscription.billingCycle]} and allows ${selected.roomLimit} rooms and ${selected.listingLimit} listings.`;
    } else {
      effect = "Choose a plan to preview the price and limits.";
    }
  } else if (kind === "grant-time") {
    const allowance = allowanceOptions.find(({ id }) => id === choice.value)?.label ?? "The time you choose";
    effect = `${allowance} will be added to the current period without a charge.`;
  } else {
    const when = timing.value === "now" ? "now" : timing.value === "period-end" ? `on ${formatSubscriptionDate(subscription.currentPeriodEnd)}` : "at the time you choose";
    effect = `Paid access ends ${when}. Listings beyond the Free limit of ${subscriptionPlans.free.listingLimit} will be hidden.`;
  }

  return (
    <dialog className="subscription-action-dialog" ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-effect`} onClose={(event) => {
      event.stopPropagation();
      onClose();
    }} onKeyDown={keepSubscriptionDialogFocus}>
      <form className="subscription-action-form" noValidate onSubmit={submit}>
        <header>
          <h2 id={`${id}-title`}>{copy.title}</h2>
          <p>{subscription.landlordName}</p>
        </header>
        <DetailField label={copy.choiceLabel} htmlFor={`${id}-choice`}>
          <div className={choice.error ? "subscription-invalid-choice" : undefined}>
            <Dropdown id={`${id}-choice`} palette items={options} value={choice.value} placeholder={copy.choiceLabel} aria-describedby={`${id}-choice-error`} onChange={choice.handleChange} onBlur={choice.handleBlur} />
          </div>
          <p className="subscription-field-error" id={`${id}-choice-error`} aria-live="polite">{choice.error}</p>
        </DetailField>
        {needsTiming && (
          <fieldset className="subscription-timing" aria-describedby={`${id}-timing-error`}>
            <legend>{kind === "cancel" ? "Cancellation timing" : "Effective date"}</legend>
            {timingOptions.map(({ id: value, label, unavailable }) => {
              const optionId = `${id}-timing-${value}`;
              return (
                <div key={value}>
                  <input id={optionId} name={`${id}-timing`} type="radio" value={value} checked={timing.value === value} disabled={unavailable} required aria-describedby={`${id}-timing-error`} onChange={() => timing.handleChange(value)} />
                  <label htmlFor={optionId}>{label}{unavailable ? " (already scheduled)" : ""}</label>
                </div>
              );
            })}
            <p className="subscription-field-error" id={`${id}-timing-error`} aria-live="polite">{timing.error}</p>
          </fieldset>
        )}
        {kind === "cancel" ? (
          <DetailField label="Note (optional)" htmlFor={`${id}-note`}>
            <textarea id={`${id}-note`} rows={2} maxLength={maxNoteLength} value={note.value} aria-invalid={Boolean(note.error)} aria-describedby={`${id}-note-error`} onChange={(event) => note.handleChange(event.target.value)} onBlur={note.handleBlur} />
            <p id={`${id}-note-error`} className="subscription-field-error" aria-live="polite">{note.error}</p>
          </DetailField>
        ) : (
          <DetailField label="Reason" htmlFor={`${id}-reason`}>
            <textarea id={`${id}-reason`} rows={2} maxLength={maxNoteLength} required value={reason.value} aria-invalid={Boolean(reason.error)} aria-describedby={`${id}-reason-error`} onChange={(event) => reason.handleChange(event.target.value)} onBlur={reason.handleBlur} />
            <p id={`${id}-reason-error`} className="subscription-field-error" aria-live="polite">{reason.error}</p>
          </DetailField>
        )}
        <p id={`${id}-effect`} className="subscription-action-effect" aria-live="polite">{effect}</p>
        <p className="subscription-field-error" aria-live="polite">{failure}</p>
        <footer className="subscription-dialog-actions">
          <button type="button" className="button button-outline" onClick={() => dialog.current?.close()}>Go back</button>
          <button type="submit" className={`button ${kind === "cancel" ? "button-outline subscription-danger" : "button-dark"}`}>{copy.confirm}</button>
        </footer>
      </form>
    </dialog>
  );
}

function SubscriptionPayments({ subscription }: { subscription: AdminSubscription }) {
  const payments = [...subscription.payments].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <>
      <DetailField label="Payment method" value={subscription.paymentMethodLabel} />
      {payments.length === 0 ? <p>No payments recorded.</p> : (
        <table className="subscription-payments" aria-label="Last five subscription payments">
          <thead><tr><th scope="col">Date</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Reference</th></tr></thead>
          <tbody>{payments.map((payment) => (
            <tr key={payment.id}>
              <td><time dateTime={payment.date}>{formatSubscriptionDate(payment.date)}</time></td>
              <td>{formatSubscriptionMoney(payment.amount)}</td>
              <td>{subscriptionPaymentStatusLabels[payment.status]}</td>
              <td>{payment.reference}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {/* TODO: Payment status comes from signature-verified provider webhooks. This page must never set payment status or store card data. */}
      <p className="subscription-payment-note">Payment details are handled by the payment provider. Card numbers are never stored here.</p>
    </>
  );
}

export function SubscriptionDetail({ subscription, canManage, onAction, onClose, headingId, today }: {
  subscription: AdminSubscription;
  canManage: boolean;
  onAction: UpdateSubscription;
  onClose: () => void;
  headingId: string;
  today: string;
}) {
  const [openRow, setOpenRow] = useState<DetailRow | null>(null);
  const [dialogKind, setDialogKind] = useState<DialogKind | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const note = useFormField(limitError, subscription.notes);
  const opener = useRef<HTMLButtonElement | null>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const noteId = useId();
  const limits = subscriptionPlans[effectiveSubscriptionPlan(subscription)];
  const terminal = subscription.status === "canceled" || subscription.status === "expired";
  const lastActive = terminal && subscription.currentPeriodEnd.slice(0, 10) < today ? subscription.currentPeriodEnd : today;
  const months = elapsedMonths(subscription.startedAt, lastActive);
  const stats = [
    { label: "Rooms", value: `${subscription.roomsUsed}/${limits.roomLimit}` },
    { label: "Listings", value: `${subscription.listingsUsed}/${limits.listingLimit}` },
    { label: "Months active", value: months },
  ];
  const actions: { kind: DialogKind; allowed: boolean }[] = [
    { kind: "change-plan", allowed: canChangeSubscription(subscription) },
    { kind: "grant-time", allowed: canGrantSubscriptionTime(subscription) },
    { kind: "cancel", allowed: canCancelSubscription(subscription) },
  ];
  const toggle = (row: DetailRow) => setOpenRow((previous) => previous === row ? null : row);

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    if (note.validateForSubmit()) {
      noteRef.current?.focus();
      return;
    }
    const saved = note.value.trim();
    if (onAction({ type: "save-note", note: saved }) === false) {
      setAnnouncement("The note could not be saved.");
      return;
    }
    note.handleChange(saved);
    setAnnouncement("Notes saved.");
  }

  function confirmAction(action: SubscriptionAction) {
    const accepted = onAction(action);
    if (accepted === false) return false;
    switch (action.type) {
      case "change-plan": setAnnouncement(action.effective === "now" ? "Plan changed." : "Plan change scheduled."); break;
      case "grant-time": setAnnouncement("Free time granted."); break;
      case "cancel": setAnnouncement(action.effective === "now" ? "Subscription canceled." : "Cancellation scheduled."); break;
    }
    return true;
  }

  return (
    <div className="subscription-detail">
      <div className="dashboard-detail-heading">
        <h2 id={headingId}>Subscription detail</h2>
        <div><button type="button" className="dashboard-icon-button subscription-detail-close" aria-label="Close subscription detail" onClick={onClose}>×</button></div>
      </div>
      <div className="dashboard-detail-content subscription-detail-scroll">
        <div className="subscription-detail-identification">
          <SubscriptionAvatar name={subscription.landlordName} />
          <div className="subscription-detail-person"><h3>{subscription.landlordName}</h3><p>{subscription.email}</p></div>
          <div className="subscription-chips"><SubscriptionPlanChip plan={subscription.plan} /><SubscriptionStatusChip status={subscription.status} /></div>
          <Link className="admin-text-link subscription-landlord-link" href={`${adminQueuePath}/${subscription.landlordId}`}>Open landlord account</Link>
        </div>
        <div className="dashboard-detail-stats">
          {stats.map(({ label, value }) => <div className="dashboard-stat" key={label}><strong className="subscription-stat-value">{value}</strong><span>{label}</span></div>)}
        </div>
        <div className="dashboard-detail-rows">
          <WorkspaceDetailRow title="Plan" icon={<TagIcon />} open={openRow === "plan"} onToggle={() => toggle("plan")}>
            <div className="subscription-detail-fields">
              <DetailField label="Plan" value={subscriptionPlanLabels[subscription.plan]} />
              <DetailField label="Price" value={formatSubscriptionRate(subscription.amount, subscription.billingCycle)} />
              <DetailField label="Cycle" value={billingCycleLabels[subscription.billingCycle]} />
              <DetailField label="Started" value={formatSubscriptionDate(subscription.startedAt)} />
              <DetailField label="Current period end" value={formatSubscriptionDate(subscription.currentPeriodEnd)} />
              <DetailField label="Next billing" value={subscription.nextBillingAt ? formatSubscriptionDate(subscription.nextBillingAt) : "Not scheduled"} />
              <DetailField label="Cancel at period end" value={subscription.cancelAtPeriodEnd ? "Yes" : "No"} />
              {subscription.pendingPlan && <DetailField label="Plan next period" value={subscriptionPlanLabels[subscription.pendingPlan]} />}
              {subscription.cancelReason && <DetailField label="Cancellation reason" value={subscription.cancelReason} />}
            </div>
          </WorkspaceDetailRow>
          <WorkspaceDetailRow title="Usage" icon={<BoxIcon />} open={openRow === "usage"} onToggle={() => toggle("usage")}>
            <div className="subscription-detail-fields">
              <DetailField label="Room limit"><SubscriptionUsage used={subscription.roomsUsed} limit={limits.roomLimit} unit="rooms" /></DetailField>
              <DetailField label="Listing limit"><SubscriptionUsage used={subscription.listingsUsed} limit={limits.listingLimit} unit="listings" /></DetailField>
            </div>
          </WorkspaceDetailRow>
          <WorkspaceDetailRow title="Payments" icon={<CreditCardIcon />} open={openRow === "payments"} onToggle={() => toggle("payments")}>
            <SubscriptionPayments subscription={subscription} />
          </WorkspaceDetailRow>
          <WorkspaceDetailRow title="Notes" icon={<EditIcon />} open={openRow === "notes"} onToggle={() => toggle("notes")}>
            <form className="subscription-notes" onSubmit={saveNote} noValidate>
              <DetailField label="Internal notes" htmlFor={noteId}>
                <textarea id={noteId} rows={4} maxLength={maxNoteLength} readOnly={!canManage} ref={noteRef} value={note.value} aria-invalid={Boolean(note.error)} aria-describedby={`${noteId}-count ${noteId}-error`} onChange={(event) => note.handleChange(event.target.value)} onBlur={note.handleBlur} />
                <span id={`${noteId}-count`} className="subscription-note-count">{note.value.length} / {maxNoteLength} characters</span>
                <p id={`${noteId}-error`} className="subscription-field-error" aria-live="polite">{note.error}</p>
              </DetailField>
              {canManage && <button type="submit" className="button button-outline" disabled={note.value.trim() === subscription.notes.trim()}>Save notes</button>}
            </form>
          </WorkspaceDetailRow>
        </div>
      </div>
      {canManage && (
        <div className="dashboard-detail-footer subscription-detail-actions">
          {actions.map(({ kind, allowed }) => (
            <button key={kind} type="button" className={`button ${kind === "cancel" ? "button-ghost subscription-danger" : "button-outline"}`} aria-haspopup="dialog" aria-disabled={!allowed} onClick={(event) => {
              if (!allowed) return;
              opener.current = event.currentTarget;
              setDialogKind(kind);
            }}>{dialogCopy[kind].title}</button>
          ))}
          <p className="subscription-action-status" role="status">{announcement}</p>
        </div>
      )}
      {canManage && dialogKind && <SubscriptionActionDialog kind={dialogKind} subscription={subscription} onAction={confirmAction} onClose={() => {
        setDialogKind(null);
        requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
      }} />}
    </div>
  );
}
