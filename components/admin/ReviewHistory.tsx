"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { auditTimestamp, isRemovedAuditActor, newestAuditFirst } from "../../lib/admin-audit";
import { auditHistorySentence } from "../../lib/admin-labels";
import { can } from "../../lib/admin-roles";
import { DetailCard } from "../ui/DetailCard";
import { ClockIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { AuditDetails } from "./AuditDetails";

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "always" });

function subscribeToClock(listener: () => void) {
  const interval = window.setInterval(listener, 60_000);
  return () => window.clearInterval(interval);
}

function getCurrentMinute() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

function relativeDate(value: string, now: number | null) {
  if (now === null) return auditTimestamp(value);
  const minutes = Math.floor((now - Date.parse(value)) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return relativeTime.format(-minutes, "minute");
  if (minutes < 1_440) return relativeTime.format(-Math.floor(minutes / 60), "hour");
  return relativeTime.format(-Math.floor(minutes / 1_440), "day");
}

export function ReviewHistory({ submissionId }: { submissionId: string }) {
  const { auditEntries, members, user } = useAdminQueue();
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const now = useSyncExternalStore(subscribeToClock, getCurrentMinute, () => null);
  // TODO: GET /api/admin/landlords/{id}/history must require review_landlords and omit IP addresses.
  // Require view_subscriptions before returning subscription entries.
  const canViewSubscriptions = can(user, "view_subscriptions");
  const entries = auditEntries.filter(({ targetId, details }) => targetId === submissionId
    && (!details.subscription || canViewSubscriptions)).sort(newestAuditFirst);

  return (
    <DetailCard icon={<ClockIcon />} title="History">
      {entries.length === 0 ? <p className="admin-muted">No actions recorded yet.</p> : (
        <ol className="admin-history" id={listId} aria-label="Review history">
          {entries.slice(0, expanded ? entries.length : 6).map((entry) => {
            const tooltipId = `${listId}-${entry.id}`;
            return (
              <li key={entry.id}>
                <p>{auditHistorySentence(entry)}{isRemovedAuditActor(entry, members) && <span className="admin-muted"> (removed)</span>}</p>
                <AuditDetails entry={entry} compact />
                <span className="admin-history-time">
                  <time dateTime={entry.createdAt} tabIndex={0} aria-describedby={tooltipId}>{relativeDate(entry.createdAt, now)}</time>
                  <span id={tooltipId} className="admin-history-tooltip" role="tooltip">{auditTimestamp(entry.createdAt)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {entries.length > 6 && <button className="admin-text-link" type="button" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show less" : `Show all (${entries.length})`}
      </button>}
    </DetailCard>
  );
}
