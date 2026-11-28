import { roleLabels } from "./admin-labels";
import type { StaffActivity, TeamMember } from "./admin-placeholder";
import { can, type StaffRole } from "./admin-roles";
import { validateEmailAddress } from "./validation";

type ProtectedAction = "change-role" | "deactivate" | "remove";
export type TeamAction = { date: string } & (
  | { type: "invite"; email: string; role: StaffRole; note: string }
  | { type: "change-role"; id: string; role: StaffRole }
  | { type: "deactivate" | "reactivate" | "remove" | "resend" | "revoke"; id: string }
);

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

export function recordStaffActivity(member: TeamMember, event: StaffActivity, completedReview = false): TeamMember {
  return {
    ...member,
    lastActiveAt: event.date,
    reviewsDone: member.reviewsDone + Number(completedReview),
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
    // TODO: Send a one-time invite link. Store only its token hash and expire it after 48 hours.
    updated = [...members, { id: `staff-invite-${members.length + 1}`, name, initials, email, role: action.role, status: "invited", online: false, lastActiveAt: null, reviewsDone: 0, activity: [], invite: { sentAt: action.date, note: action.note.trim() } }];
    description = `Invited ${email}`;
  } else {
    const member = members.find(({ id, removed }) => id === action.id && !removed);
    if (!member) return members;
    let next: TeamMember;
    switch (action.type) {
      case "change-role":
        if (member.role === action.role || teamActionBlock(members, actor, member, action.type)) return members;
        next = { ...member, role: action.role };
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
        next = { ...member, invite: { ...member.invite, sentAt: action.date } };
        description = `Resent invite to ${member.email}`;
        break;
      case "revoke":
        if (member.status !== "invited") return members;
        next = { ...member, status: "deactivated", removed: true };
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
