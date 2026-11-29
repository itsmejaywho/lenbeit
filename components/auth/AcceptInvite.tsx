"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { roleLabels } from "../../lib/admin-labels";
import { acceptInvitePath, applyInviteAcceptance, findPendingInvite, hashInviteToken } from "../../lib/admin-team";
import { readMockTeam, updateMockTeam } from "../../lib/mock-team-store";
import { useFormField } from "../../lib/useFormField";
import { registrationPasswordHint, validateConfirmPassword, validateFullName, validateRegistrationPassword } from "../../lib/validation";
import { StaffRolePermissions } from "../admin/StaffRolePermissions";
import { AuthCard } from "./AuthCard";
import { AuthField } from "./AuthField";
import { PasswordStrength } from "./PasswordStrength";

type Invite = NonNullable<ReturnType<typeof findPendingInvite>>;
type Result = { type: "valid"; member: Invite } | { type: "invalid" } | { type: "success" };

const invalidInvite: Result = { type: "invalid" };

export function AcceptInvite() {
  const router = useRouter();
  const query = useSearchParams().toString();
  const [result, setResult] = useState<Result | null>(() => query ? null : invalidInvite);

  useEffect(() => {
    if (!query) return;
    const tokens = new URLSearchParams(query).getAll("token");
    let current = true;

    async function loadInvite() {
      try {
        const member = tokens.length === 1 && tokens[0]
          ? findPendingInvite(readMockTeam(), await hashInviteToken(tokens[0]))
          : undefined;
        if (current) setResult(member ? { type: "valid", member } : invalidInvite);
      } catch {
        if (current) setResult(invalidInvite);
      } finally {
        if (current) router.replace(acceptInvitePath, { scroll: false });
      }
    }

    void loadInvite();
    return () => { current = false; };
  }, [query, router]);

  function complete(accepted: boolean) {
    setResult(accepted ? { type: "success" } : invalidInvite);
    requestAnimationFrame(() => document.getElementById("auth-card-heading")?.focus());
  }

  if (query || !result) return null;
  if (result.type === "invalid") {
    return (
      <AuthCard variant="invite" heading="Invite unavailable" description="This invite is unavailable. Ask your admin to send a new one." align="center">
        <Link className="button button-dark login-submit" href="/login">Log in</Link>
      </AuthCard>
    );
  }
  if (result.type === "success") {
    return (
      <AuthCard variant="invite" heading="Account created." description="Next, set up two-factor authentication." align="center">
        <div className="accept-invite-next">
          <p>Two-factor setup is coming soon.</p>
          <Link className="button button-dark login-submit" href="/login">Log in</Link>
        </div>
      </AuthCard>
    );
  }
  return <InviteForm member={result.member} complete={complete} />;
}

function InviteForm({ member, complete }: { member: Invite; complete: (accepted: boolean) => void }) {
  const { invite } = member;
  const name = useFormField((value) => validateFullName(value) ?? (value.trim().length > 100 ? "Enter 100 characters or fewer." : null));
  const password = useFormField(validateRegistrationPassword);
  const confirm = useFormField((value) => validateConfirmPassword(value, password.value));
  const consent = useFormField((value) => value ? null : "You must agree to continue.");
  const nameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = [[name, nameRef], [password, passwordRef], [confirm, confirmRef], [consent, consentRef]] as const;
    const firstInvalid = fields.map(([field]) => field.validateForSubmit()).findIndex(Boolean);
    if (firstInvalid >= 0) {
      fields[firstInvalid][1].current?.focus();
      return;
    }

    submitting.current = true;
    // TODO: When wiring the API, keep the original token in memory until submit. The backend must verify it against the stored hash and expiry.
    // TODO: Create the user with only the invited role. The client must never send a role.
    // TODO: Mark the invite used in the same transaction, start two-factor setup, and write an audit log entry.
    password.handleChange("");
    confirm.handleChange("");
    try {
      complete(await updateMockTeam((members) => applyInviteAcceptance(members, invite, name.value)));
    } catch {
      complete(false);
    }
  }

  return (
    <AuthCard variant="invite" heading="Join the team" description={`You were invited as ${roleLabels[invite.role]} by ${invite.inviter}.`}>
      <form className="login-form" noValidate onSubmit={submit}>
        <AuthField id="invite-email" label="Email" type="email" autoComplete="email" value={member.email} readOnly />
        <StaffRolePermissions role={invite.role} headingId="invite-permissions" />
        <AuthField id="invite-name" label="Full name" autoComplete="name" value={name.value} required
          error={name.error} validAfterBlur={name.validAfterBlur} inputRef={nameRef} onChange={name.handleChange} onBlur={name.handleBlur} />
        <AuthField id="invite-password" label="Password" type="password" autoComplete="new-password" value={password.value} required
          error={password.error} validAfterBlur={password.validAfterBlur} inputRef={passwordRef} helperText={registrationPasswordHint}
          onChange={(value) => {
            password.handleChange(value);
            confirm.revalidateWith((confirmation) => validateConfirmPassword(confirmation, value));
          }}
          onBlur={password.handleBlur} after={<PasswordStrength value={password.value} />} />
        <AuthField id="invite-confirm-password" label="Confirm password" type="password" autoComplete="new-password" value={confirm.value} required
          error={confirm.error} validAfterBlur={confirm.validAfterBlur} inputRef={confirmRef} onChange={confirm.handleChange} onBlur={confirm.handleBlur} />
        <div className="register-consent-field">
          <div className="register-consent-row">
            <input id="invite-consent" ref={consentRef} type="checkbox" required checked={Boolean(consent.value)}
              aria-invalid={consent.error ? true : undefined} aria-describedby="invite-consent-error"
              onChange={(event) => consent.handleChange(event.target.checked ? "agreed" : "")} onBlur={consent.handleBlur} />
            <label htmlFor="invite-consent">I will keep landlord documents confidential and use them only for verification.</label>
          </div>
          <p className="login-error" id="invite-consent-error" aria-live="polite">{consent.error}</p>
        </div>
        <button className="button button-dark login-submit" type="submit">Create account</button>
      </form>
    </AuthCard>
  );
}
