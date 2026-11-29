import { meetsRegistrationPasswordRules } from "../../lib/validation";

export function PasswordStrength({ value }: { value: string }) {
  if (!value) return null;
  const strength = !meetsRegistrationPasswordRules(value) ? "weak" : value.length >= 12 ? "strong" : "okay";
  const activeBars = strength === "weak" ? 1 : strength === "okay" ? 2 : 3;

  return (
    <div className={`register-strength register-strength-${strength}`}>
      <div className="register-strength-bars" aria-hidden="true">
        {[1, 2, 3].map((bar) => <span className={bar <= activeBars ? "register-strength-active" : ""} key={bar} />)}
      </div>
      <span>Password strength: {strength}</span>
    </div>
  );
}
