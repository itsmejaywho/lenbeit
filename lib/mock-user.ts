import type { DemoRole } from "./demo-role";

export type VerificationStatus = "not_submitted" | "pending" | "approved" | "rejected";

export type DashboardUserStatus = {
  emailVerified: boolean;
  verificationStatus: VerificationStatus;
  name: string;
};

// Replace this local demo status with the authenticated user's status when auth is connected.
export const mockUser: DashboardUserStatus & { role: DemoRole } = {
  emailVerified: true,
  verificationStatus: "approved",
  name: "Jordan Reyes",
  role: "landlord",
};
