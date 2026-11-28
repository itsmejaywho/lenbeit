import type { StaffRole } from "./admin-roles";

export const demoRoleCookie = "demo-role";
export type DemoRole = "landlord" | StaffRole;

export function readDemoRole(value: string | undefined): DemoRole {
  return value === "admin" || value === "reviewer" ? value : "landlord";
}
