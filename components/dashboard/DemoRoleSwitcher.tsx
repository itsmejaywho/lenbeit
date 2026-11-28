"use client";

import { useSyncExternalStore } from "react";
import { adminQueuePath, staffRoleOptions } from "../../lib/admin-labels";
import { demoRoleCookie, readDemoRole, type DemoRole } from "../../lib/demo-role";
import { Dropdown } from "../ui/Dropdown";

const roles = [{ id: "landlord", label: "Landlord" }, ...staffRoleOptions];

function subscribeRole(listener: () => void) {
  window.addEventListener("pageshow", listener);
  window.addEventListener("focus", listener);
  return () => {
    window.removeEventListener("pageshow", listener);
    window.removeEventListener("focus", listener);
  };
}

function getRole(): DemoRole {
  const cookie = document.cookie.split(/;\s*/).find((entry) => entry.startsWith(`${demoRoleCookie}=`));
  return readDemoRole(cookie?.slice(demoRoleCookie.length + 1));
}

export function DemoRoleSwitcher({ role }: { role: DemoRole }) {
  const selected = useSyncExternalStore(subscribeRole, getRole, () => role);
  if (process.env.NODE_ENV !== "development") return null;

  return (
    <div className="demo-role-switcher">
      <span>Demo role</span>
      <Dropdown items={roles} value={selected} aria-label="Change demo role" variant="inline" palette onChange={(nextRole) => {
        document.cookie = `${demoRoleCookie}=${nextRole}; Path=/; SameSite=Lax`;
        window.location.assign(nextRole === "landlord" ? "/dashboard" : adminQueuePath);
      }} />
    </div>
  );
}
