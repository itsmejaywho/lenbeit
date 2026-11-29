import type { AuditEntry, SubscriptionAuditAction, SubscriptionAuditField } from "./admin-audit";
import { subscriptionPlans, type AdminSubscription, type PlanId } from "./admin-subscriptions-placeholder";

export type SubscriptionAction =
  | { type: "change-plan"; plan: PlanId; effective: "now" | "next-period"; reason: string }
  | { type: "grant-time"; months: number; reason: string }
  | { type: "cancel"; effective: "now" | "period-end"; reason: string; note: string }
  | { type: "save-note"; note: string };

type Transition = { subscription: AdminSubscription; action: SubscriptionAuditAction; details: AuditEntry["details"] };
const planAuditFields = ["plan", "amount", "billingCycle", "currentPeriodEnd", "nextBillingAt", "pendingPlan"] as const;

function hasOpenSubscription(subscription: AdminSubscription) {
  return subscription.status !== "canceled" && subscription.status !== "expired";
}

export function canChangeSubscription(subscription: AdminSubscription) {
  return hasOpenSubscription(subscription) && !subscription.cancelAtPeriodEnd;
}

export function canGrantSubscriptionTime(subscription: AdminSubscription) {
  return hasOpenSubscription(subscription) && subscription.plan !== "free";
}

export function canCancelSubscription(subscription: AdminSubscription) {
  return hasOpenSubscription(subscription) && subscription.plan !== "free";
}

function addCalendarMonths(value: string, months: number) {
  const result = new Date(value);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result.toISOString();
}

function extendFrom(value: string, date: string, months: number) {
  return addCalendarMonths(Date.parse(value) > Date.parse(date) ? value : date, months);
}

function recordTransition(before: AdminSubscription, after: AdminSubscription, action: SubscriptionAuditAction,
  fields: readonly SubscriptionAuditField[], reason: string,
  terms: Pick<NonNullable<AuditEntry["details"]["subscription"]>, "effective" | "months"> = {}, note?: string): Transition {
  const changes = fields.map((field) => ({ field, before: before[field] ?? null, after: after[field] ?? null }));
  return { subscription: after, action, details: { reason, note, subscription: { id: before.id, changes, ...terms } } };
}

export function applySubscriptionAction(subscription: AdminSubscription, action: SubscriptionAction, date: string): Transition | null {
  // TODO: Read plan prices and limits from the plans table. Treat client plan IDs only as requests.
  // TODO: Verify payment provider webhook signatures before changing payment statuses. Never store or display card data.
  if (action.type === "save-note") {
    const notes = action.note.trim();
    if (action.note.length > 500 || notes === subscription.notes) return null;
    return recordTransition(subscription, { ...subscription, notes }, "note_added", ["notes"], notes ? "Updated subscription notes." : "Cleared subscription notes.");
  }

  const reason = action.reason.trim();
  if (!reason || action.reason.length > 500) return null;

  if (action.type === "change-plan") {
    if (!canChangeSubscription(subscription) || !Object.hasOwn(subscriptionPlans, action.plan) || action.plan === subscription.plan) return null;
    if (action.effective === "next-period") {
      if (action.plan === subscription.pendingPlan) return null;
      return recordTransition(subscription, { ...subscription, pendingPlan: action.plan }, "plan_changed", planAuditFields, reason, { effective: action.effective });
    }

    const plan = subscriptionPlans[action.plan];
    const months = subscription.billingCycle === "yearly" ? 12 : 1;
    const amount = subscription.billingCycle === "yearly" ? plan.yearlyPrice : plan.monthlyPrice;
    const nextBillingAt = action.plan === "free" ? null : subscription.nextBillingAt ?? addCalendarMonths(date, months);
    const currentPeriodEnd = subscription.plan === "free" && nextBillingAt ? nextBillingAt : subscription.currentPeriodEnd;
    const after = { ...subscription, plan: action.plan, pendingPlan: null, amount, nextBillingAt, currentPeriodEnd };
    return recordTransition(subscription, after, "plan_changed", planAuditFields, reason, { effective: action.effective });
  }

  if (action.type === "grant-time") {
    if (!canGrantSubscriptionTime(subscription) || !Number.isInteger(action.months) || action.months < 1 || action.months > 3) return null;
    const { currentPeriodEnd, nextBillingAt } = subscription;
    const after = { ...subscription, currentPeriodEnd: extendFrom(currentPeriodEnd, date, action.months), nextBillingAt: nextBillingAt && extendFrom(nextBillingAt, date, action.months) };
    return recordTransition(subscription, after, "time_granted", ["currentPeriodEnd", "nextBillingAt"], reason, { months: action.months });
  }

  if (!canCancelSubscription(subscription) || action.note.length > 500 || (action.effective === "period-end" && subscription.cancelAtPeriodEnd)) return null;
  const cancelAtPeriodEnd = action.effective === "period-end";
  const after: AdminSubscription = {
    ...subscription, cancelAtPeriodEnd, cancelReason: reason, pendingPlan: null, nextBillingAt: null,
    status: cancelAtPeriodEnd ? subscription.status : "canceled",
    currentPeriodEnd: cancelAtPeriodEnd ? subscription.currentPeriodEnd : date,
  };
  return recordTransition(subscription, after, "subscription_canceled", ["status", "currentPeriodEnd", "nextBillingAt", "cancelAtPeriodEnd", "cancelReason", "pendingPlan"], reason, { effective: action.effective }, action.note.trim());
}
