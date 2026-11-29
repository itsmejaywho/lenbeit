import { roleLabels } from "./admin-labels";
import { inviteExpiration, type StaffActivity, type TeamInviteRecord, type TeamMember } from "./admin-placeholder";
import { can, type StaffRole } from "./admin-roles";
import { validateEmailAddress } from "./validation";

type ProtectedAction = "change-role" | "deactivate" | "remove";
export type TeamAction = { date: string } & (
  | { type: "invite"; email: string; role: StaffRole; note: string; tokenHash: string }
  | { type: "change-role"; id: string; role: StaffRole }
  | { type: "resend"; id: string; tokenHash: string }
  | { type: "deactivate" | "reactivate" | "remove" | "revoke"; id: string }
);

export const acceptInvitePath = "/admin/accept-invite";

export async function hashInviteToken(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function inviteExpiryLabel(expiresAt: string, now = Date.now()) {
  const hours = Math.ceil((Date.parse(expiresAt) - now) / 3_600_000);
  if (hours <= 0) return "Expired";
  const days = Math.ceil(hours / 24);
  if (hours >= 24) return `Expires in ${days} ${days === 1 ? "day" : "days"}`;
  return `Expires in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

export function findPendingInvite(members: TeamMember[], tokenHash: string, now = Date.now()) {
  return members.find((member): member is TeamMember & { invite: TeamInviteRecord } => {
    const { invite } = member;
    return !member.removed && member.status === "invited" && invite?.tokenHash === tokenHash
      && invite.status === "pending" && Date.parse(invite.expiresAt) > now;
  });
}

export function applyInviteAcceptance(members: TeamMember[], shownInvite: TeamInviteRecord, name: string) {
  const member = findPendingInvite(members, shownInvite.tokenHash);
  if (!member || member.invite.role !== shownInvite.role) return members;
  const { invite } = member;
  const fullName = name.trim();
  const initials = fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  // The role comes from the invite record. It is never read from the URL or form.
  const active: TeamMember = { ...member, name: fullName, initials, role: invite.role, status: "active", invite: { ...invite, status: "used" } };
  return members.map((existing) => existing === member ? active : existing);
}

function createInvite(role: StaffRole, inviter: string, sentAt: string, note: string, tokenHash: string): TeamInviteRecord {
  return { role, inviter, sentAt, note, tokenHash, status: "pending", expiresAt: inviteExpiration(sentAt, role) };
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateInviteEmail(email: string, members: readonly TeamMember[]) {
  return validateEmailAddress(email) ?? (members.some((member) => !member.removed && normalizeEmail(member.email) === normalizeEmail(email))
    ? "This email already belongs to a team member."
    : null);
}

export function teamActionBlock(members: readonly TeamMember[], actor: TeamMember, member: TeamMember, action: ProtectedAction) {
  // TODO: The backend must refuse to remove, deactivate, or demote the last active admin, including concurrent requests.
  if (member.role === "admin" && member.status === "active"
    && !members.some((other) => other.id !== member.id && other.status === "active" && other.role === "admin" && !other.removed)) {
    return "At least one active admin is required.";
  }
  if (member.id !== actor.id) return;
  if (action === "change-role") return "You cannot change your own role.";
  return action === "deactivate" ? "You cannot deactivate yourself." : "You cannot remove yourself.";
}

function recordStaffActivity(member: TeamMember, event: StaffActivity): TeamMember {
  return {
    ...member,
    lastActiveAt: event.date,
    activity: [event, ...member.activity],
  };
}

export function applyTeamAction(members: TeamMember[], actor: TeamMember, action: TeamAction) {
  if (actor.status !== "active" || !can(actor, "manage_team")) return members;
  let updated: TeamMember[];
  let description: string;

  if (action.type === "invite") {
    if (validateInviteEmail(action.email, members) || action.note.length > 200) return members;
    const email = normalizeEmail(action.email);
    const names = email.split("@")[0].split(/[._+-]+/).filter(Boolean);
    const name = names.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ") || email;
    const initials = (names.length > 1 ? names[0][0] + names[names.length - 1][0] : name.slice(0, 2)).toUpperCase();
    // TODO: Send a one-time invite link. Store only its token hash and apply the expiry for the invited role.
    const invite = createInvite(action.role, actor.name, action.date, action.note.trim(), action.tokenHash);
    updated = [...members, { id: `staff-invite-${members.length + 1}`, name, initials, email, role: action.role, status: "invited", online: false, lastActiveAt: null, reviewsDone: 0, activity: [], invite }];
    description = `Invited ${email}`;
  } else {
    const member = members.find(({ id, removed }) => id === action.id && !removed);
    if (!member) return members;
    let next: TeamMember;
    switch (action.type) {
      case "change-role":
        if (member.role === action.role || teamActionBlock(members, actor, member, action.type)) return members;
        next = { ...member, role: action.role };
        if (member.status === "invited" && member.invite) {
          next.invite = { ...member.invite, role: action.role, expiresAt: inviteExpiration(member.invite.sentAt, action.role) };
        }
        description = `Changed ${member.name}’s role to ${roleLabels[action.role]}`;
        break;
      case "deactivate":
        if (member.status !== "active" || teamActionBlock(members, actor, member, action.type)) return members;
        // TODO: End all sessions immediately on deactivation and revoke document access.
        next = { ...member, status: "deactivated", online: false };
        description = `Deactivated ${member.name}`;
        break;
      case "reactivate":
        if (member.status !== "deactivated") return members;
        next = { ...member, status: "active" };
        description = `Reactivated ${member.name}`;
        break;
      case "resend":
        if (member.status !== "invited" || !member.invite) return members;
        next = { ...member, invite: createInvite(member.role, actor.name, action.date, member.invite.note, action.tokenHash) };
        description = `Resent invite to ${member.email}`;
        break;
      case "revoke":
        if (member.status !== "invited" || !member.invite) return members;
        next = { ...member, status: "deactivated", removed: true, invite: { ...member.invite, status: "revoked" } };
        description = `Revoked invite for ${member.email}`;
        break;
      case "remove":
        if (teamActionBlock(members, actor, member, action.type)) return members;
        // TODO: Retain removed members' past actions in the audit log.
        next = { ...member, status: "deactivated", online: false, removed: true };
        description = `Removed ${member.name}`;
        break;
    }
    updated = members.map((existing) => existing.id === member.id ? next : existing);
  }

  // TODO: Write an audit log entry for every invite, role change, and deactivation.
  return updated.map((member) => member.id === actor.id ? recordStaffActivity(member, { description, date: action.date }) : member);
}
