"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { adminAuditPath, adminTeamPath, memberStatusLabels, permissionLabels, roleLabels, staffRoleOptions } from "../../lib/admin-labels";
import { inviteExpiration, type TeamMember } from "../../lib/admin-placeholder";
import { decisionDate } from "../../lib/admin-review";
import { can, permissions, staffRoles, type StaffRole } from "../../lib/admin-roles";
import { acceptInvitePath, findPendingInvite, hashInviteToken, inviteExpiryLabel, teamActionBlock, type TeamAction } from "../../lib/admin-team";
import { DetailCard } from "../ui/DetailCard";
import { Dropdown, type DropdownItem } from "../ui/Dropdown";
import { StatusChip } from "../ui/StatusChip";
import { CheckIcon, ClockIcon, MoreIcon, PeopleIcon, ShieldCheckIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { StaffActivity, staffActivityEntries } from "./StaffActivity";
import { TeamInvite } from "./TeamInvite";

type Confirmation = { member: TeamMember } & (
  | { type: "change-role"; role: StaffRole }
  | { type: "deactivate" | "remove" }
);

const confirmationLabels = { "change-role": "Change role", deactivate: "Deactivate", remove: "Remove" };
type ImmediateAction = "reactivate" | "resend" | "revoke";

function TeamMemberRow({ member, onAction, onConfirm }: {
  member: TeamMember;
  onAction: (type: ImmediateAction, member: TeamMember) => void;
  onConfirm: (action: Confirmation, openerId: string) => void;
}) {
  const { members, user } = useAdminQueue();
  const roleId = `team-role-${member.id}`;
  const menuId = `team-actions-${member.id}`;
  const roleBlocked = teamActionBlock(members, user, member, "change-role");
  const items: DropdownItem[] = [];
  if (member.status === "invited") {
    items.push(
      { id: "resend", label: "Resend invite", onSelect: () => onAction("resend", member) },
      { id: "revoke", label: "Revoke invite", onSelect: () => onAction("revoke", member) },
    );
  } else if (member.status === "active") {
    items.push({ id: "deactivate", label: "Deactivate", disabledReason: teamActionBlock(members, user, member, "deactivate"), onSelect: () => onConfirm({ type: "deactivate", member }, menuId) });
  } else {
    items.push({ id: "reactivate", label: "Reactivate", onSelect: () => onAction("reactivate", member) });
  }
  items.push({ id: "remove", label: "Remove", variant: "danger", dividerBefore: true, disabledReason: teamActionBlock(members, user, member, "remove"), onSelect: () => onConfirm({ type: "remove", member }, menuId) });

  return (
    <tr role="row">
      <th className="team-member-cell" role="rowheader" scope="row">
        <div className="team-member-identity">
          <span className="admin-initial" aria-hidden="true">{member.initials}</span>
          <div><strong>{member.name}</strong>{member.id === user.id && <span className="team-you">You</span>}<span className="team-member-email">{member.email}</span></div>
        </div>
      </th>
      <td role="cell" className="team-role-cell">
        <label htmlFor={roleId} className="team-cell-label">Role<span className="sr-only"> for {member.name}</span></label>
        <Dropdown id={roleId} palette items={staffRoleOptions} value={member.role} disabled={Boolean(roleBlocked)}
          aria-label={`Role for ${member.name}, ${roleLabels[member.role]}`} aria-describedby={roleBlocked ? `${roleId}-reason` : undefined}
          onChange={(value) => {
            const option = staffRoleOptions.find(({ id }) => id === value);
            if (!roleBlocked && option && option.id !== member.role) onConfirm({ type: "change-role", member, role: option.id }, roleId);
          }} />
        {roleBlocked && <p id={`${roleId}-reason`} className="admin-muted team-role-reason">{roleBlocked}</p>}
      </td>
      <td role="cell">
        <span className="team-cell-label" aria-hidden="true">Status</span>
        <StatusChip status={member.status} label={memberStatusLabels[member.status]} />
        {member.status === "invited" && member.invite && <span className="team-invite-expiry">{inviteExpiryLabel(member.invite.expiresAt)}</span>}
      </td>
      <td role="cell"><span className="team-cell-label" aria-hidden="true">Last active</span>{member.lastActiveAt ? <time dateTime={member.lastActiveAt}>{decisionDate(member.lastActiveAt)}</time> : "Never"}</td>
      <td role="cell" className="admin-table-number"><span className="team-cell-label" aria-hidden="true">Reviews done</span>
        <Link className="admin-text-link" href={`${adminAuditPath}?${new URLSearchParams({ person: member.id })}`} aria-label={`${member.reviewsDone} reviews done, audit log for ${member.name}`}>{member.reviewsDone}</Link>
      </td>
      <td className="team-action-cell" role="cell"><Dropdown id={menuId} items={items} trigger={<MoreIcon />} variant="icon" placement="bottom-end" aria-label={`Actions for ${member.name}`} palette /></td>
    </tr>
  );
}

export function TeamPage() {
  const { members, user, auditEntries, updateTeam } = useAdminQueue();
  const router = useRouter();
  const inviteRequested = useSearchParams().get("invite") === "1";
  const [openedModal, setModal] = useState<"invite" | Confirmation | null>(null);
  const modal = inviteRequested ? "invite" : openedModal;
  const [activityMemberId, setActivityMemberId] = useState(user.id);
  const [message, setMessage] = useState("");
  const [copyInvite, setCopyInvite] = useState<{ token: string; tokenHash: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const inviteButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const visibleMembers = members.filter(({ removed }) => !removed);
  const activityMember = members.find(({ id }) => id === activityMemberId) ?? user;
  const showCopyInvite = process.env.NODE_ENV === "development" && copyInvite && findPendingInvite(members, copyInvite.tokenHash);

  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
  }, [modal]);

  function openModal(content: "invite" | Confirmation, openerId: string) {
    opener.current = document.getElementById(openerId);
    setModal(content);
  }

  function handleClose() {
    setModal(null);
    if (inviteRequested) router.replace(adminTeamPath, { scroll: false });
    const target = opener.current;
    opener.current = null;
    requestAnimationFrame(() => {
      (target?.isConnected && !target.matches(":disabled") ? target : inviteButton.current)?.focus();
    });
  }

  function announceInvite(email: string, role: StaffRole, date: string, token: string, tokenHash: string) {
    setMessage(`Invite sent to ${email}. ${inviteExpiryLabel(inviteExpiration(date, role))}.`);
    setCopyStatus("");
    // Delete this development-only copy control when invite email delivery is connected.
    if (process.env.NODE_ENV === "development") setCopyInvite({ token, tokenHash });
  }

  async function copyLink(token: string) {
    try {
      const url = new URL(acceptInvitePath, window.location.origin);
      url.searchParams.set("token", token);
      await navigator.clipboard.writeText(url.href);
      setCopyStatus("Invite link copied.");
    } catch {
      setCopyStatus("Could not copy the invite link.");
    }
  }

  async function perform(type: ImmediateAction, member: TeamMember) {
    const date = new Date().toISOString();
    try {
      if (type === "resend") {
        const token = crypto.randomUUID();
        const tokenHash = await hashInviteToken(token);
        if (await updateTeam({ type, id: member.id, date, tokenHash })) {
          announceInvite(member.email, member.role, date, token, tokenHash);
          return;
        }
      } else if (await updateTeam({ type, id: member.id, date })) {
        setMessage(type === "revoke" ? `Invite revoked for ${member.email}.` : `${member.name} reactivated.`);
        setCopyInvite(null);
        if (type === "revoke") requestAnimationFrame(() => inviteButton.current?.focus());
        return;
      }
    } catch {
      // The placeholder store can be unavailable if the browser blocks storage.
    }
    setMessage("Could not update the team. Try again.");
  }

  async function confirm(event: FormEvent<HTMLFormElement>, action: Confirmation) {
    event.preventDefault();
    const { member, type } = action;
    const blocked = teamActionBlock(members, user, member, type);
    if (blocked) return;
    const details = { id: member.id, date: new Date().toISOString() };
    const change: TeamAction = action.type === "change-role" ? { type, ...details, role: action.role } : { type: action.type, ...details };
    try {
      if (!await updateTeam(change)) return;
    } catch {
      setMessage("Could not update the team. Try again.");
      dialog.current?.close();
      return;
    }
    setCopyInvite(null);
    setMessage(`${member.name}${type === "change-role" ? "’s role was updated." : type === "deactivate" ? " was deactivated." : " was removed."}`);
    dialog.current?.close();
  }

  if (!can(user, "manage_team")) return null;

  return (
    <main className="admin-review-detail team-page">
      <header className="team-page-heading">
        <div><h1>Team</h1><p>Add people who can review landlord applications.</p></div>
        <button id="team-invite-button" ref={inviteButton} type="button" className="button button-dark" onClick={() => openModal("invite", "team-invite-button")}>Invite member</button>
      </header>
      <p className="team-notice" role="status">{message}</p>
      {showCopyInvite && copyInvite && (
        <div className="team-copy-invite">
          <button className="button button-outline" type="button" onClick={() => copyLink(copyInvite.token)}>Copy invite link</button>
          <span role="status">{copyStatus}</span>
        </div>
      )}

      <DetailCard icon={<PeopleIcon />} title="Members">
        <table className="team-roster" role="table" aria-label="Team members">
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Member</th>
              <th scope="col" role="columnheader">Role</th>
              <th scope="col" role="columnheader">Status</th>
              <th scope="col" role="columnheader">Last active</th>
              <th scope="col" role="columnheader" className="admin-table-number">Reviews done</th>
              <th scope="col" role="columnheader"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visibleMembers.map((member) => <TeamMemberRow key={member.id} member={member} onAction={perform} onConfirm={openModal} />)}
          </tbody>
        </table>
      </DetailCard>

      <div className="team-support-cards">
        <DetailCard icon={<ShieldCheckIcon />} title="Role permissions">
          <table className="team-permissions" aria-label="Role permissions">
            <thead><tr><th scope="col">Permission</th>{staffRoles.map((role) => <th scope="col" key={role}>{roleLabels[role]}</th>)}</tr></thead>
            <tbody>{permissions.map((permission) => <tr key={permission}>
              <th scope="row">{permissionLabels[permission]}</th>
              {staffRoles.map((role) => <td key={role}>{can({ role }, permission) ? <span><CheckIcon />Yes</span> : "No"}</td>)}
            </tr>)}</tbody>
          </table>
        </DetailCard>
        <DetailCard icon={<ClockIcon />} title="Activity">
          <div className="team-form-field">
            <label htmlFor="team-activity-member">Member</label>
            <Dropdown id="team-activity-member" palette value={activityMember.id} aria-label={`Activity member, ${activityMember.name}`} onChange={setActivityMemberId}
              items={members.map(({ id, name, removed }) => ({ id, label: removed ? `${name} (removed)` : name }))} />
          </div>
          <StaffActivity entries={staffActivityEntries(auditEntries, activityMember.id, activityMember.activity)} />
        </DetailCard>
      </div>

      <dialog className="admin-review-dialog team-dialog" aria-labelledby="team-dialog-title" ref={dialog} onClose={handleClose}>
        {modal && <>
          <h2 id="team-dialog-title">{modal === "invite" ? "Invite member" : `${confirmationLabels[modal.type]} ${modal.member.name}?`}</h2>
          {modal === "invite" ? <TeamInvite announce={announceInvite} close={() => dialog.current?.close()} /> : (
            <form className="team-invite-form" onSubmit={(event) => confirm(event, modal)}>
              <p className="team-confirm-copy">{modal.type === "change-role"
                ? `${modal.member.name} will become ${modal.role === "admin" ? "an" : "a"} ${roleLabels[modal.role]}. Their permissions will update immediately.`
                : `${modal.member.name} will no longer be able to sign in and will lose access to documents immediately.${modal.type === "remove" ? " Their past activity will be kept." : ""}`}</p>
              <div className="admin-decision-actions">
                <button className="button button-outline" type="button" onClick={() => dialog.current?.close()}>Cancel</button>
                <button className="button button-dark" type="submit">{confirmationLabels[modal.type]}</button>
              </div>
            </form>
          )}
        </>}
      </dialog>
    </main>
  );
}
