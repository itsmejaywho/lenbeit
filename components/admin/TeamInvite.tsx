"use client";

import { useRef, useState, type FormEvent } from "react";
import { roleLabels, staffRoleOptions } from "../../lib/admin-labels";
import type { StaffRole } from "../../lib/admin-roles";
import { hashInviteToken, validateInviteEmail } from "../../lib/admin-team";
import { useFormField } from "../../lib/useFormField";
import { Dropdown } from "../ui/Dropdown";
import { useAdminQueue } from "./AdminQueueContext";
import { StaffRolePermissions } from "./StaffRolePermissions";

export function TeamInvite({ close, announce }: {
  close: () => void;
  announce: (email: string, role: StaffRole, sentAt: string, token: string, tokenHash: string) => void;
}) {
  const { members, updateTeam } = useAdminQueue();
  const [role, setRole] = useState<StaffRole>("reviewer");
  const email = useFormField((value) => validateInviteEmail(value, members));
  const note = useFormField((value) => value.length > 200 ? "Use 200 characters or fewer." : null);
  const emailInput = useRef<HTMLInputElement>(null);
  const noteInput = useRef<HTMLTextAreaElement>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const emailError = email.validateForSubmit();
    const noteError = note.validateForSubmit();
    if (emailError || noteError) {
      (emailError ? emailInput.current : noteInput.current)?.focus();
      return;
    }
    const address = email.value.trim().toLowerCase();
    setSending(true);
    setSendError("");
    try {
      const date = new Date().toISOString();
      const token = crypto.randomUUID();
      const tokenHash = await hashInviteToken(token);
      if (await updateTeam({ type: "invite", email: address, role, note: note.value, date, tokenHash })) {
        announce(address, role, date, token, tokenHash);
        close();
        return;
      }
    } catch {
      // The placeholder store can be unavailable if the browser blocks storage.
    }
    setSending(false);
    setSendError("Could not send the invite. Try again.");
  }

  return (
    <form className="team-invite-form" onSubmit={submit} noValidate>
      <div className="team-form-field">
        <label htmlFor="team-invite-email">Email</label>
        <input id="team-invite-email" ref={emailInput} type="email" required autoComplete="email" value={email.value}
          aria-invalid={Boolean(email.error)} aria-describedby="team-invite-email-error"
          onChange={(event) => email.handleChange(event.target.value)} onBlur={email.handleBlur} />
        <p id="team-invite-email-error" className="team-field-error" aria-live="polite">{email.error}</p>
      </div>
      <div className="team-form-field">
        <label htmlFor="team-invite-role">Role</label>
        <Dropdown id="team-invite-role" palette items={staffRoleOptions} value={role} aria-label={`Role, ${roleLabels[role]}`} onChange={(value) => {
          const option = staffRoleOptions.find(({ id }) => id === value);
          if (option) setRole(option.id);
        }} />
        <StaffRolePermissions role={role} headingId="team-role-preview-heading" heading="h3" />
      </div>
      <div className="team-form-field">
        <label htmlFor="team-invite-note">Personal note <span className="admin-muted">(optional)</span></label>
        <textarea id="team-invite-note" ref={noteInput} rows={2} maxLength={200} value={note.value}
          aria-invalid={Boolean(note.error)} aria-describedby="team-invite-note-length team-invite-note-error"
          onChange={(event) => note.handleChange(event.target.value)} onBlur={note.handleBlur} />
        <span id="team-invite-note-length" className="admin-muted">{note.value.length}/200 characters</span>
        <p id="team-invite-note-error" className="team-field-error" aria-live="polite">{note.error}</p>
      </div>
      <p className="team-field-error" aria-live="polite">{sendError}</p>
      <div className="admin-decision-actions">
        <button className="button button-outline" type="button" onClick={close}>Cancel</button>
        <button className="button button-dark" type="submit" disabled={sending}>Send invite</button>
      </div>
    </form>
  );
}
