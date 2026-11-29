export function validateEmailAddress(value: string) {
  if (!value.trim()) return "Enter your email address.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
    ? null
    : "Enter a valid email address.";
}

export function validateNonEmptyPassword(value: string) {
  return value.trim() ? null : "Enter your password.";
}

export function validateFullName(value: string) {
  if (!value.trim()) return "Enter your full name.";
  return value.trim().length >= 2 ? null : "Enter at least 2 characters.";
}

export const registrationPasswordHint = "At least 8 characters, with a letter and a number";

export function meetsRegistrationPasswordRules(value: string) {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value);
}

export function validateRegistrationPassword(value: string) {
  return validateNonEmptyPassword(value) ?? (meetsRegistrationPasswordRules(value) ? null : "Use at least 8 characters with a letter and a number.");
}

export function validateConfirmPassword(value: string, password: string) {
  if (!value.trim()) return "Confirm your password.";
  return value === password ? null : "Passwords do not match.";
}
