"use client";

import { demoRoleCookie, type DemoRole } from "../../lib/demo-role";
import { Dropdown } from "../ui/Dropdown";

const roles = [{ id: "landlord", label: "Landlord" }, { id: "admin", label: "Admin" }];

export function DemoRoleSwitcher({ role }: { role: DemoRole }) {
  if (process.env.NODE_ENV !== "development") return null;

  return (
    <div className={`demo-role-switcher${role === "landlord" ? " demo-role-switcher-landlord" : ""}`}>
      <span>Demo role</span>
      <Dropdown items={roles} value={role} aria-label="Change demo role" variant="inline" onChange={(nextRole) => {
        document.cookie = `${demoRoleCookie}=${nextRole}; Path=/; SameSite=Lax`;
        window.location.assign(nextRole === "admin" ? "/admin/landlords" : "/dashboard");
      }} />
    </div>
  );
}
