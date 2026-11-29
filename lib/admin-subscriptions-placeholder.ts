import { adminSubmissions } from "./admin-placeholder";

// Placeholder prices, limits, and features to test with real landlords. TODO: Read these from the server's plans table.
export const subscriptionPlans = {
  free: { name: "Free", monthlyPrice: 0, yearlyPrice: 0, roomLimit: 3, listingLimit: 3, features: ["Room and listing management"] },
  pro: { name: "Pro", monthlyPrice: 499, yearlyPrice: 4990, roomLimit: 15, listingLimit: 15, features: ["Higher room and listing limits"] },
  business: { name: "Business", monthlyPrice: 999, yearlyPrice: 9990, roomLimit: 60, listingLimit: 60, features: ["Highest room and listing limits"] },
} as const;

export type PlanId = keyof typeof subscriptionPlans;
export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "expired";
export type PaymentStatus = "paid" | "failed" | "refunded";

export type AdminSubscription = {
  id: string;
  landlordId: string;
  landlordName: string;
  email: string;
  plan: PlanId;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  startedAt: string;
  currentPeriodEnd: string;
  nextBillingAt: string | null;
  amount: number;
  roomsUsed: number;
  listingsUsed: number;
  paymentMethodLabel: "GCash" | "Maya" | "Card" | "None";
  cancelAtPeriodEnd: boolean;
  cancelReason: string | null;
  notes: string;
  pendingPlan?: PlanId | null;
  payments: { id: string; date: string; amount: number; status: PaymentStatus; reference: string }[];
};

// A verified landlord in good standing is an active account. Free accounts count.
export const ACTIVE_ACCOUNT_VERIFICATION_STATUS = "approved";
// An active subscription is a paid plan whose payment is current, including trials.
export const CURRENT_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = ["active", "trialing"];

export function isActiveSubscription({ status, plan }: AdminSubscription) {
  return plan !== "free" && CURRENT_SUBSCRIPTION_STATUSES.includes(status);
}

export function effectiveSubscriptionPlan({ plan, status }: AdminSubscription): PlanId {
  return status === "canceled" || status === "expired" ? "free" : plan;
}

type SubscriptionSeed = [
  name: string, plan: PlanId, cycle: BillingCycle, status: SubscriptionStatus,
  rooms: number, listings: number, periodEnd: string, method: AdminSubscription["paymentMethodLabel"], cancelAtPeriodEnd?: boolean,
];

const seeds: SubscriptionSeed[] = [
  ["Gabriel Cruz", "pro", "monthly", "active", 7, 5, "2026-12-12", "GCash"],
  ["Sofia Ramos", "business", "yearly", "active", 49, 42, "2027-01-08", "Card"],
  ["Mika Santos", "free", "monthly", "active", 2, 1, "2026-12-10", "None"],
  ["Celine Torres", "pro", "monthly", "past_due", 15, 10, "2026-11-28", "Maya"],
  ["Andres Dizon", "free", "monthly", "active", 1, 1, "2026-12-18", "None"],
  ["Bianca Aquino", "pro", "yearly", "trialing", 4, 2, "2026-12-04", "Card"],
  ["Luis Herrera", "pro", "monthly", "active", 9, 8, "2026-12-06", "GCash", true],
  ["Camille Garcia", "free", "monthly", "active", 3, 3, "2026-12-20", "None"],
  ["Paolo Rivera", "pro", "monthly", "canceled", 5, 4, "2026-11-24", "Maya"],
  ["Tala Mendoza", "free", "monthly", "active", 2, 2, "2026-12-17", "None"],
  ["Josie Lim", "pro", "yearly", "active", 10, 5, "2026-12-03", "Card"],
  ["Dante Reyes", "business", "monthly", "past_due", 31, 22, "2026-11-25", "GCash"],
  ["Elena Flores", "free", "monthly", "expired", 1, 0, "2026-11-19", "None"],
  ["Ramon Lopez", "pro", "monthly", "active", 12, 7, "2026-12-23", "Maya"],
  ["Nela Ong", "free", "monthly", "active", 1, 1, "2026-12-29", "None"],
  ["Arman Tan", "pro", "monthly", "active", 2, 1, "2026-12-13", "Card"],
];

export const mockSubscriptions: AdminSubscription[] = seeds.map((seed, index) => {
  const [landlordName, plan, billingCycle, status, roomsUsed, listingsUsed, currentPeriodEnd, paymentMethodLabel, cancelAtPeriodEnd = false] = seed;
  const id = `subscription-${index + 1}`;
  const landlord = adminSubmissions.find(({ name }) => name === landlordName);
  const amount = billingCycle === "yearly" ? subscriptionPlans[plan].yearlyPrice : subscriptionPlans[plan].monthlyPrice;
  // TODO: Payment status comes only from verified, signed provider webhooks. Never store or show card data.
  const payments: AdminSubscription["payments"] = plan === "free" || status === "trialing" ? [] :
    (billingCycle === "yearly" ? [4] : index === 0 ? [11, 10, 9, 8, 7, 6] : [11, 10]).map((month, position) => ({
      id: `${id}-payment-${position + 1}`,
      date: `2026-${String(month).padStart(2, "0")}-12`,
      amount,
      status: position === 0 && status === "past_due" ? "failed" : position === 0 && status === "canceled" ? "refunded" : "paid",
      reference: `DEMO-${index + 1}${String.fromCharCode(65 + position)}`,
    }));
  return {
    id, landlordId: landlord?.id ?? `account-${index + 1}`, landlordName,
    email: landlord?.email ?? `${landlordName.toLowerCase().replaceAll(" ", ".")}@example.com`,
    plan, billingCycle, status, startedAt: status === "trialing" ? "2026-11-20" : "2026-03-12", currentPeriodEnd,
    nextBillingAt: plan === "free" || cancelAtPeriodEnd || status === "canceled" || status === "expired" ? null : currentPeriodEnd,
    amount, roomsUsed, listingsUsed, paymentMethodLabel, cancelAtPeriodEnd,
    cancelReason: cancelAtPeriodEnd || status === "canceled" ? "Requested by landlord" : null,
    notes: index === 0 ? "Prefers email for billing questions." : "", payments,
  };
});
