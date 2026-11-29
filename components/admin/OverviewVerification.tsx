"use client";

import Link from "next/link";
import { useState } from "react";
import { adminQueuePath } from "../../lib/admin-labels";
import { byLongestWait, formatWaitingDays, queueHref } from "../../lib/admin-review";
import { can } from "../../lib/admin-roles";
import { subscriptionDateKey, subscriptionToday } from "../../lib/admin-subscription-labels";
import { DetailCard } from "../ui/DetailCard";
import { ShieldCheckIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { OverviewMetric } from "./OverviewMetric";

const days = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

export function OverviewVerification() {
  const { user, submissions, auditEntries } = useAdminQueue();
  const [today] = useState(subscriptionToday);
  if (!can(user, "review_landlords")) return null;
  const verificationLink = <Link href={adminQueuePath} className="button button-dark">Open landlord verification</Link>;
  if (user.role !== "admin") return verificationLink;

  const pending = submissions.filter(({ status }) => status === "pending").sort(byLongestWait);
  const inReview = submissions.filter(({ status }) => status === "in-review").length;
  const month = today.slice(0, 7);
  const decided = submissions.filter(({ decision }) => decision);
  const thisMonth = decided.filter(({ decision }) => decision && subscriptionDateKey(decision.date).startsWith(month));
  const approved = thisMonth.filter(({ status }) => status === "approved").length;
  const rejected = thisMonth.filter(({ status }) => status === "rejected").length;

  const submittedAt = new Map<string, string>();
  const decisionAt = new Map<string, string>();
  for (const entry of auditEntries) {
    if (entry.action === "submitted" && !submittedAt.has(entry.targetId)) submittedAt.set(entry.targetId, entry.createdAt);
    if (entry.action === "approved" || entry.action === "rejected") decisionAt.set(entry.targetId, entry.createdAt);
  }
  const durations = decided.flatMap(({ id, decision }) => {
    const submitted = submittedAt.get(id);
    const decided = decisionAt.get(id) ?? decision?.date;
    if (!submitted || !decided) return [];
    const duration = (Date.parse(decided) - Date.parse(submitted)) / 86_400_000;
    return duration >= 0 ? [duration] : [];
  });
  const average = durations.length ? days.format(durations.reduce((sum, duration) => sum + duration, 0) / durations.length) : null;

  return (
    <>
      <div className="overview-metric-grid" role="group" aria-label="Verification summary">
        <OverviewMetric label="Pending review" value={pending.length} href={queueHref("queue=pending")}
          support={pending.length ? `Oldest submitted ${formatWaitingDays(pending[0].waitingDays)}` : undefined} />
        <OverviewMetric label="In review" value={inReview} href={queueHref("queue=in-review")} />
        <OverviewMetric label="Approved this month" value={approved} href={queueHref("queue=approved")} />
        <OverviewMetric label="Rejected this month" value={rejected} href={queueHref("queue=rejected")} />
        <OverviewMetric label="Average time to decision" value={average ? `${average} ${average === "1" ? "day" : "days"}` : "No data"} href={adminQueuePath} />
      </div>
      <div className="overview-needs-review">
        <DetailCard icon={<ShieldCheckIcon />} title="Needs review" action={verificationLink}>
          {pending.length ? <ul className="overview-review-list">
            {pending.slice(0, 5).map(({ id, name, waitingDays }) => (
              <li key={id}>
                <div><strong>{name}</strong><span>Submitted {formatWaitingDays(waitingDays)}</span></div>
                <Link className="button button-outline" href={queueHref("queue=pending", id)} aria-label={`Review ${name}`}>Review</Link>
              </li>
            ))}
          </ul> : <p className="admin-muted">No pending submissions.</p>}
        </DetailCard>
      </div>
    </>
  );
}
