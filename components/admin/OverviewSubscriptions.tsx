"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { auditTimestamp, newestAuditFirst, type AuditEntry } from "../../lib/admin-audit";
import { auditActionLabel } from "../../lib/admin-labels";
import { can } from "../../lib/admin-roles";
import { formatSubscriptionDate, formatSubscriptionMoney, formatSubscriptionRate, subscriptionDateKey, subscriptionPlanLabels, subscriptionToday } from "../../lib/admin-subscription-labels";
import { nearLimitRatio, subscriptionSummary } from "../../lib/admin-subscription-summary";
import { effectiveSubscriptionPlan, isActiveSubscription, subscriptionPlans, type AdminSubscription, type PlanId } from "../../lib/admin-subscriptions-placeholder";
import { DetailCard } from "../ui/DetailCard";
import { ClockIcon, CreditCardIcon, ListIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { OverviewMetric } from "./OverviewMetric";
import { keepSubscriptionDialogFocus, SubscriptionAvatar, SubscriptionDetail, SubscriptionPlanChip, SubscriptionStatusChip } from "./SubscriptionDetail";

const attentionTabs = [
  { id: "past-due", label: "Past due" },
  { id: "near-limit", label: "Near limit" },
  { id: "canceling", label: "Canceling soon" },
] as const;
type AttentionTab = typeof attentionTabs[number]["id"];
const matchingLabels = { active: "Active subscriptions", paid: "Paid plans", free: "Free plans" } as const;
type MatchingList = keyof typeof matchingLabels;
type OpenDetail = (subscription: AdminSubscription, opener: HTMLButtonElement) => void;
const visibleRows = 5;
const plans = Object.keys(subscriptionPlanLabels) as PlanId[];
const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
const relativeDays = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function roomLimit(subscription: AdminSubscription) {
  return subscriptionPlans[effectiveSubscriptionPlan(subscription)].roomLimit;
}

function SubscriptionList({ subscriptions, describe, onView }: {
  subscriptions: AdminSubscription[];
  describe: (subscription: AdminSubscription) => string;
  onView: OpenDetail;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  if (!subscriptions.length) return <p className="admin-muted subscription-list-empty">Nothing needs attention</p>;
  return (
    <>
      <ul id={id} className="overview-subscription-list">
        {subscriptions.slice(0, expanded ? subscriptions.length : visibleRows).map((subscription) => (
          <li key={subscription.id}>
            <SubscriptionAvatar name={subscription.landlordName} />
            <div className="overview-subscription-person">
              <strong>{subscription.landlordName}</strong>
              <div className="subscription-chips"><SubscriptionPlanChip plan={subscription.plan} /><SubscriptionStatusChip status={subscription.status} /></div>
              <span>{describe(subscription)}</span>
            </div>
            <button className="button button-ghost subscription-view" type="button" aria-haspopup="dialog" aria-label={`View ${subscription.landlordName} subscription`}
              onClick={(event: MouseEvent<HTMLButtonElement>) => onView(subscription, event.currentTarget)}>View</button>
          </li>
        ))}
      </ul>
      {subscriptions.length > visibleRows && <button className="admin-text-link subscription-show-all" type="button" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show less" : `Show all (${subscriptions.length})`}
      </button>}
    </>
  );
}

function changeLabel(entry: AuditEntry) {
  const details = entry.details.subscription;
  if (entry.action !== "plan_changed" || !details) return auditActionLabel(entry);
  const scheduled = details.effective === "next-period";
  const plan = details.changes.find(({ field }) => field === (scheduled ? "pendingPlan" : "plan"))?.after;
  return plan === "free" || plan === "pro" || plan === "business"
    ? `${scheduled ? "Plan change scheduled to" : "Plan changed to"} ${subscriptionPlanLabels[plan]}`
    : auditActionLabel(entry);
}

export function OverviewSubscriptions() {
  const { user, subscriptions, auditEntries, updateSubscription } = useAdminQueue();
  const section = useRef<HTMLElement>(null);
  const [tab, setTab] = useState<AttentionTab>("past-due");
  const [matching, setMatching] = useState<MatchingList | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [today] = useState(subscriptionToday);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const attention = useRef<HTMLDivElement>(null);
  const mix = useRef<HTMLDivElement>(null);
  const matchingHeading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const openedFromMatching = useRef(false);
  useEffect(() => {
    if (window.location.hash === "#subscriptions") section.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }, []);

  useEffect(() => {
    if (selectedId && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selectedId]);

  if (!can(user, "view_subscriptions")) return null;

  const summary = subscriptionSummary(subscriptions);
  const details = subscriptions.find(({ id }) => id === selectedId);
  const attentionRows = {
    "past-due": subscriptions.filter(({ status }) => status === "past_due"),
    "near-limit": subscriptions.filter((subscription) => subscription.roomsUsed / roomLimit(subscription) >= nearLimitRatio),
    canceling: subscriptions.filter(({ cancelAtPeriodEnd }) => cancelAtPeriodEnd),
  };
  const descriptions = {
    "past-due": (item: AdminSubscription) => `Payment failed · ${formatSubscriptionRate(item.amount, item.billingCycle)}`,
    "near-limit": (item: AdminSubscription) => `${item.roomsUsed} of ${roomLimit(item)} rooms`,
    canceling: (item: AdminSubscription) => `Ends ${formatSubscriptionDate(item.currentPeriodEnd)}`,
  };
  const matchingRows = !matching ? [] : subscriptions.filter((item) => matching === "active" ? isActiveSubscription(item) : (item.plan === "free") === (matching === "free"));
  const recentChanges = auditEntries.filter(({ details }) => details.subscription).sort(newestAuditFirst).slice(0, 5);

  function focusAttention(id: AttentionTab) {
    setTab(id);
    attention.current?.scrollIntoView({ behavior: "instant", block: "start" });
    tabs.current[attentionTabs.findIndex((item) => item.id === id)]?.focus({ preventScroll: true });
  }

  function showMatching(id: MatchingList) {
    setMatching(id);
    requestAnimationFrame(() => {
      matchingHeading.current?.scrollIntoView({ behavior: "instant", block: "start" });
      matchingHeading.current?.focus({ preventScroll: true });
    });
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = attentionTabs.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = index === 0 ? last : index - 1; break;
      case "ArrowRight": next = index === last ? 0 : index + 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    setTab(attentionTabs[next].id);
    tabs.current[next]?.focus();
  }

  function openDetail(subscription: AdminSubscription, button: HTMLButtonElement) {
    opener.current = button;
    openedFromMatching.current = Boolean(mix.current?.contains(button));
    setSelectedId(subscription.id);
  }

  function closeDetail() {
    setSelectedId(null);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) {
        opener.current.focus({ preventScroll: true });
        return;
      }
      const activeTab = tabs.current[attentionTabs.findIndex(({ id }) => id === tab)];
      const fallback = openedFromMatching.current ? matchingHeading.current : activeTab;
      (fallback ?? activeTab)?.focus();
    });
  }

  // If a full subscription list is needed later, add it back as /admin/subscriptions with filters.
  return (
    <section id="subscriptions" ref={section} className="overview-subscriptions" aria-labelledby="overview-subscriptions-title">
      <h2 id="overview-subscriptions-title">Subscriptions</h2>
      <div className="overview-metric-grid overview-subscription-summary" role="group" aria-label="Subscription summary">
        <OverviewMetric label="Active subscriptions" value={summary.activePaid} onClick={() => showMatching("active")}
          support={`of ${summary.paid} paid · ${summary.pastDue} past due · ${summary.canceling} canceling`} />
        <OverviewMetric label="Paid vs Free"
          value={<button type="button" onClick={() => showMatching("paid")}>{summary.paid} paid</button>}
          support={<button type="button" onClick={() => showMatching("free")}>{summary.free} free</button>} />
        <OverviewMetric label="Past due" value={summary.pastDue} onClick={() => focusAttention("past-due")} />
        <OverviewMetric label="Canceling soon" value={summary.canceling} onClick={() => focusAttention("canceling")} />
        <OverviewMetric label="Monthly revenue" value={formatSubscriptionMoney(Math.round(summary.estimatedRevenue))} support="Estimated"
          tooltip="Calculated from placeholder plans." onClick={() => showMatching("active")} />
      </div>

      <div className="overview-subscription-grid">
        <div ref={attention} className="overview-attention">
          <DetailCard icon={<CreditCardIcon />} title="Subscriptions needing attention">
            <div className="dashboard-tabs overview-subscription-tabs" role="tablist" aria-label="Subscriptions needing attention">
              {attentionTabs.map(({ id, label }, index) => (
                <button key={id} type="button" role="tab" ref={(element) => { tabs.current[index] = element; }} id={`subscription-tab-${id}`}
                  aria-selected={id === tab} aria-controls={`subscription-panel-${id}`} tabIndex={id === tab ? 0 : -1} className={id === tab ? "is-active" : ""}
                  onClick={() => setTab(id)} onKeyDown={(event) => onTabKey(event, index)}>{label} ({attentionRows[id].length})</button>
              ))}
            </div>
            {attentionTabs.map(({ id }) => (
              <div key={id} id={`subscription-panel-${id}`} role="tabpanel" aria-labelledby={`subscription-tab-${id}`} hidden={tab !== id}>
                <SubscriptionList subscriptions={attentionRows[id]} describe={descriptions[id]} onView={openDetail} />
              </div>
            ))}
          </DetailCard>
        </div>
        <div className="overview-subscription-side">
          <div ref={mix}>
            <DetailCard icon={<ListIcon />} title="Plan mix">
              <div className="overview-plan-bar" aria-hidden="true">
                {plans.filter((plan) => summary.planCounts[plan] > 0).map((plan) => <div className={`is-${plan}`} key={plan} style={{ flexGrow: summary.planCounts[plan] }} />)}
              </div>
              <ul className="overview-plan-legend" aria-label="Distribution by plan">
                {plans.map((plan) => <li key={plan}><SubscriptionPlanChip plan={plan} /><span>{summary.planCounts[plan]} · {percent.format(subscriptions.length ? summary.planCounts[plan] / subscriptions.length : 0)}</span></li>)}
              </ul>
              <p className="overview-paid-free">{summary.paid} paid · {summary.free} free</p>
              {matching && <div className="overview-matching-subscriptions">
                <h3 ref={matchingHeading} tabIndex={-1}>{matchingLabels[matching]}</h3>
                <SubscriptionList key={matching} subscriptions={matchingRows} describe={(item) => formatSubscriptionRate(item.amount, item.billingCycle)} onView={openDetail} />
              </div>}
            </DetailCard>
          </div>
          <DetailCard icon={<ClockIcon />} title="Recent subscription changes">
            {recentChanges.length ? <ol className="overview-subscription-changes">
              {recentChanges.map((entry) => {
                const days = (Date.parse(subscriptionDateKey(entry.createdAt)) - Date.parse(today)) / 86_400_000;
                return <li key={entry.id}><span>{changeLabel(entry)} · {entry.targetName}</span><span aria-hidden="true"> · </span>
                  <time dateTime={entry.createdAt} title={auditTimestamp(entry.createdAt)}>{relativeDays.format(days, "day")}</time></li>;
              })}
            </ol> : <p className="admin-muted subscription-list-empty">No recent subscription changes.</p>}
          </DetailCard>
        </div>
      </div>
      <dialog ref={dialog} className="overview-subscription-sheet" aria-labelledby="overview-subscription-sheet-title" onKeyDown={keepSubscriptionDialogFocus}
        onClose={(event) => { if (event.target === event.currentTarget) closeDetail(); }}>
        {details && <SubscriptionDetail key={details.id} subscription={details} today={today} headingId="overview-subscription-sheet-title" canManage={can(user, "manage_subscriptions")}
          onAction={(action) => updateSubscription(details.id, action)} onClose={() => dialog.current?.close()} />}
      </dialog>
    </section>
  );
}
