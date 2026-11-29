import { isActiveSubscription, type AdminSubscription, type PlanId } from "./admin-subscriptions-placeholder";

export const nearLimitRatio = 0.8;

export function subscriptionSummary(subscriptions: readonly AdminSubscription[]) {
  // TODO: Compute counts and estimated revenue on the server. Any future exports must be admin-only, aggregate-only, and audited.
  const planCounts: Record<PlanId, number> = { free: 0, pro: 0, business: 0 };
  let activePaid = 0;
  let pastDue = 0;
  let canceling = 0;
  let estimatedRevenue = 0;

  for (const subscription of subscriptions) {
    const { plan, status, cancelAtPeriodEnd, amount, billingCycle } = subscription;
    planCounts[plan]++;
    if (status === "past_due") pastDue++;
    if (cancelAtPeriodEnd) canceling++;
    if (!isActiveSubscription(subscription)) continue;
    activePaid++;
    estimatedRevenue += billingCycle === "yearly" ? amount / 12 : amount;
  }

  return { planCounts, activePaid, paid: planCounts.pro + planCounts.business, free: planCounts.free, pastDue, canceling, estimatedRevenue };
}
