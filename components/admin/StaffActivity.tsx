"use client";

import { newestAuditFirst, type AuditEntry } from "../../lib/admin-audit";
import { auditSentence } from "../../lib/admin-labels";
import type { StaffActivity as ActivityEntry } from "../../lib/admin-placeholder";
import { decisionDate } from "../../lib/admin-review";
import { can } from "../../lib/admin-roles";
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

export function OverviewActivity() {
  const { user, members, auditEntries } = useAdminQueue();
  const showTeam = can(user, "view_audit_log");
  const entries = showTeam
    ? [...auditEntries.filter(({ actorRole }) => actorRole !== "landlord").sort(newestAuditFirst)
      .map((entry) => ({ description: auditSentence(entry), date: entry.createdAt })),
      ...members.flatMap(({ name, activity }) => activity.map(({ description, date }) => ({
        description: `${name} ${description.charAt(0).toLowerCase()}${description.slice(1)}`, date,
      })))].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    : staffActivityEntries(auditEntries, user.id);
  return (
    <div id="activity" className={showTeam ? "overview-recent-activity" : "admin-own-activity"}>
      <DetailCard icon={<ClockIcon />} title={showTeam ? "Recent activity" : "My activity"}><StaffActivity entries={entries} limit={10} /></DetailCard>
    </div>
  );
}
