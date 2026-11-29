import { subscriptionPlans, type BillingCycle, type PaymentStatus, type PlanId, type SubscriptionStatus } from "./admin-subscriptions-placeholder";

export const subscriptionStatusLabels = { active: "Active", trialing: "Trialing", past_due: "Past due", canceled: "Canceled", expired: "Expired" } satisfies Record<SubscriptionStatus, string>;
export const billingCycleLabels = { monthly: "Monthly", yearly: "Yearly" } satisfies Record<BillingCycle, string>;
export const billingPeriodLabels = { monthly: "month", yearly: "year" } satisfies Record<BillingCycle, string>;
export const subscriptionPaymentStatusLabels = { paid: "Paid", failed: "Failed", refunded: "Refunded" } satisfies Record<PaymentStatus, string>;
export const subscriptionPlanLabels = {
  free: subscriptionPlans.free.name,
  pro: subscriptionPlans.pro.name,
  business: subscriptionPlans.business.name,
} satisfies Record<PlanId, string>;

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Singapore", day: "numeric", month: "short", year: "numeric" });
const dateKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" });

export function formatSubscriptionMoney(amount: number) {
  return money.format(amount);
}

export function formatSubscriptionRate(amount: number, cycle: BillingCycle) {
  return `${formatSubscriptionMoney(amount)} / ${billingPeriodLabels[cycle]}`;
}

export function formatSubscriptionDate(value: string) {
  return date.format(new Date(value));
}

export function subscriptionDateKey(value: string | Date) {
  return dateKey.format(new Date(value));
}

export function subscriptionToday() {
  return subscriptionDateKey(new Date());
}
