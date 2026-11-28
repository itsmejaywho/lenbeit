"use client";

import { newestAuditFirst, type AuditEntry } from "../../lib/admin-audit";
import { auditSentence } from "../../lib/admin-labels";
import type { StaffActivity as ActivityEntry } from "../../lib/admin-placeholder";
import { decisionDate } from "../../lib/admin-review";
import { DetailCard } from "../ui/DetailCard";
import { ClockIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";

export function staffActivityEntries(entries: readonly AuditEntry[], actorId: string, teamActivity: readonly ActivityEntry[] = []) {
  const reviews = entries.filter((entry) => entry.actorId === actorId).sort(newestAuditFirst)
    .map((entry) => ({ description: auditSentence(entry), date: entry.createdAt }));
  return [...teamActivity, ...reviews].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}

export function StaffActivity({ entries, limit = 5 }: { entries: readonly ActivityEntry[]; limit?: number }) {
  return entries.length ? (
    <ol className="admin-staff-activity">
      {entries.slice(0, limit).map(({ description, date }, index) => (
        <li key={`${date}-${index}`}><span>{description}</span><time dateTime={date}>{decisionDate(date)}</time></li>
      ))}
    </ol>
  ) : <p className="admin-muted">No recent activity.</p>;
}

export function MyActivity() {
  const { user, auditEntries } = useAdminQueue();
  return (
    <div id="activity" className="admin-own-activity">
      <DetailCard icon={<ClockIcon />} title="My activity"><StaffActivity entries={staffActivityEntries(auditEntries, user.id, user.role === "admin" ? user.activity : [])} limit={10} /></DetailCard>
    </div>
  );
}
