import { mockAdmins, type TeamMember } from "./admin-placeholder";

const teamKey = "demo-admin-team-v1";
let storedValue: string | null = null;
let members = mockAdmins;

export function readMockTeam() {
  try {
    const value = window.localStorage.getItem(teamKey);
    if (value !== storedValue) {
      const parsed = value ? JSON.parse(value) : null;
      members = Array.isArray(parsed) && parsed.every((member) => typeof member?.id === "string" && Array.isArray(member.activity))
        ? parsed as TeamMember[]
        : mockAdmins;
      storedValue = value;
    }
    return members;
  } catch {
    return mockAdmins;
  }
}

export function subscribeMockTeam(listener: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === teamKey || event.key === null) listener();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(teamKey, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(teamKey, listener);
  };
}

export function updateMockTeam(update: (current: TeamMember[]) => TeamMember[]) {
  // Serialize demo updates across tabs so one invite can only be accepted once.
  return navigator.locks.request(teamKey, () => {
    const current = readMockTeam();
    const updated = update(current);
    if (updated === current) return false;
    // Only token hashes and roster data are persisted. Passwords never enter this store.
    window.localStorage.setItem(teamKey, JSON.stringify(updated));
    window.dispatchEvent(new Event(teamKey));
    return true;
  });
}
