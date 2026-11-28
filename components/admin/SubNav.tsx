"use client";

import Link from "next/link";
import type { SubNavSection } from "../../lib/admin-subnav";
import { PlusIcon } from "../ui/icons";

type TeamMember = { id: string; name: string; initials: string; online: boolean };

export function SubNav({ section, active, counts, team, inviteHref, view, onNavigate }: {
  section: SubNavSection;
  active: string;
  counts: Readonly<Record<string, number>>;
  team: readonly TeamMember[];
  inviteHref?: string;
  view: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav className="admin-subnav" aria-label={section.label}>
      {section.groups.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.items.map((item) => {
              const query = new URLSearchParams();
              if (view) query.set("view", view);
              if (item.id !== "all") query.set("queue", item.id);
              return (
                <li key={item.id}>
                  <Link href={`${section.href}${query.size ? `?${query}` : ""}`} aria-current={active === item.id ? "page" : undefined} onNavigate={onNavigate}>
                    <span>{item.label}</span><span className="admin-count">{counts[item.id] ?? 0}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {section.showTeam && team.length > 0 && (
        <section className="admin-team">
          <div className="admin-team-heading">
            <h2>Team</h2>
            {inviteHref && <Link className="admin-team-invite" href={inviteHref} aria-label="Invite team member" onNavigate={onNavigate}><PlusIcon /></Link>}
          </div>
          <ul>
            {team.map((member) => (
              <li key={member.id} className="admin-team-member">
                <span className="admin-initial" aria-hidden="true">{member.initials}</span>
                <span>{member.name}</span>
                <span className="admin-online-dot" data-online={member.online} role="img" aria-label={member.online ? "Online" : "Offline"} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </nav>
  );
}
