"use client";

import { useSyncExternalStore } from "react";
import { demoRoleCookie, type DemoRole } from "../../lib/demo-role";
import { Dropdown } from "../ui/Dropdown";

const roles = [{ id: "landlord", label: "Landlord" }, { id: "admin", label: "Admin" }];

function subscribeRole(listener: () => void) {
  window.addEventListener("pageshow", listener);
  window.addEventListener("focus", listener);
  return () => {
    window.removeEventListener("pageshow", listener);
    window.removeEventListener("focus", listener);
  };
}

function getRole(): DemoRole {
  return document.cookie.split("; ").includes(`${demoRoleCookie}=admin`) ? "admin" : "landlord";
}

export function DemoRoleSwitcher({ role }: { role: DemoRole }) {
  const selected = useSyncExternalStore(subscribeRole, getRole, () => role);
  if (process.env.NODE_ENV !== "development") return null;

  return (
    <div className="demo-role-switcher">
      <span>Demo role</span>
      <Dropdown items={roles} value={selected} aria-label="Change demo role" variant="inline" palette onChange={(nextRole) => {
        document.cookie = `${demoRoleCookie}=${nextRole}; Path=/; SameSite=Lax`;
        window.location.assign(nextRole === "admin" ? "/admin/landlords" : "/dashboard");
      }} />
    </div>
  );
}
