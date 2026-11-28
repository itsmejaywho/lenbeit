import { adminQueuePath, flagLabels, reviewFlags, reviewStatuses, statusLabels } from "./admin-labels";

export type SubNavItem = { id: string; label: string };
export type SubNavSection = {
  href: string;
  label: string;
  groups: readonly { title: string; items: readonly SubNavItem[] }[];
  showTeam?: boolean;
};

export const adminSubNav: Record<string, SubNavSection | undefined> = {
  landlords: {
    href: adminQueuePath,
    label: "Landlord queues",
    groups: [
      { title: "Queues", items: [{ id: "all", label: "All submissions" }, ...reviewStatuses.map((id) => ({ id, label: statusLabels[id] }))] },
      { title: "Flagged", items: reviewFlags.map((id) => ({ id, label: flagLabels[id] })) },
    ],
    showTeam: true,
  },
};
