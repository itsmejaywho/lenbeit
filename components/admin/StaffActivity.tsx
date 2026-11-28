"use client";

import type { StaffActivity as ActivityEntry } from "../../lib/admin-placeholder";
import { decisionDate } from "../../lib/admin-review";
import { DetailCard } from "../ui/DetailCard";
import { ClockIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";

export function StaffActivity({ entries }: { entries: readonly ActivityEntry[] }) {
  return entries.length ? (
    <ul className="admin-staff-activity">
      {entries.slice(0, 5).map(({ description, date }, index) => (
        <li key={`${date}-${index}`}><span>{description}</span><time dateTime={date}>{decisionDate(date)}</time></li>
      ))}
    </ul>
  ) : <p className="admin-muted">No recent activity.</p>;
}

export function MyActivity() {
  const { user } = useAdminQueue();
  return (
    <div id="activity" className="admin-own-activity">
      <DetailCard icon={<ClockIcon />} title="My activity"><StaffActivity entries={user.activity} /></DetailCard>
    </div>
  );
}
