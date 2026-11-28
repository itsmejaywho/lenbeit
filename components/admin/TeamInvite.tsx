"use client";

import { useRef, useState, type FormEvent } from "react";
import { permissionLabels, roleLabels, staffRoleOptions } from "../../lib/admin-labels";
import { can, permissions, type StaffRole } from "../../lib/admin-roles";
import { validateInviteEmail } from "../../lib/admin-team";
import { useFormField } from "../../lib/useFormField";
import { Dropdown } from "../ui/Dropdown";
import { CheckIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";

export function TeamInvite({ close, announce }: { close: () => void; announce: (message: string) => void }) {
  const { members, updateTeam } = useAdminQueue();
  const [role, setRole] = useState<StaffRole>("reviewer");
  const email = useFormField((value) => validateInviteEmail(value, members));
  const note = useFormField((value) => value.length > 200 ? "Use 200 characters or fewer." : null);
  const emailInput = useRef<HTMLInputElement>(null);
  const noteInput = useRef<HTMLTextAreaElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const emailError = email.validateForSubmit();
    const noteError = note.validateForSubmit();
    if (emailError || noteError) {
      (emailError ? emailInput.current : noteInput.current)?.focus();
      return;
    }
    const address = email.value.trim().toLowerCase();
    updateTeam({ type: "invite", email: address, role, note: note.value, date: new Date().toISOString() });
    announce(`Invite sent to ${address}. The link expires in 48 hours.`);
    close();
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
        <section className="team-role-preview" aria-labelledby="team-role-preview-heading">
          <h3 id="team-role-preview-heading">What this role can do</h3>
          <ul aria-label={`${roleLabels[role]} permissions`}>
            {permissions.filter((permission) => can({ role }, permission)).map((permission) => (
              <li key={permission}><CheckIcon />{permissionLabels[permission]}</li>
            ))}
          </ul>
        </section>
      </div>
      <div className="team-form-field">
        <label htmlFor="team-invite-note">Personal note <span className="admin-muted">(optional)</span></label>
        <textarea id="team-invite-note" ref={noteInput} rows={2} maxLength={200} value={note.value}
          aria-invalid={Boolean(note.error)} aria-describedby="team-invite-note-length team-invite-note-error"
          onChange={(event) => note.handleChange(event.target.value)} onBlur={note.handleBlur} />
        <span id="team-invite-note-length" className="admin-muted">{note.value.length}/200 characters</span>
        <p id="team-invite-note-error" className="team-field-error" aria-live="polite">{note.error}</p>
      </div>
      <div className="admin-decision-actions">
        <button className="button button-outline" type="button" onClick={close}>Cancel</button>
        <button className="button button-dark" type="submit">Send invite</button>
      </div>
    </form>
  );
}
