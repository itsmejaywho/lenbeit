import { checklistLabels, type idLabels, type proofLabels, type ReviewFlag, type ReviewStatus } from "./admin-labels";

export const mockAdmins = [
  { id: "admin-1", name: "Mara Santos", initials: "MS", online: true },
  { id: "admin-2", name: "Eli Navarro", initials: "EN", online: true },
  { id: "admin-3", name: "Nina Flores", initials: "NF", online: false },
] as const;

export const currentAdmin = mockAdmins[0];
export type AdminId = (typeof mockAdmins)[number]["id"];
export type ChecklistItem = keyof typeof checklistLabels;
export const checklistItems = Object.keys(checklistLabels) as ChecklistItem[];

export type Submission = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: ReviewStatus;
  assignedTo: AdminId | null;
  checklist: Record<ChecklistItem, boolean>;
  notes: string[];
  notesCount: number;
  flags: ReviewFlag[];
  idType: keyof typeof idLabels;
  proofType: keyof typeof proofLabels;
  waitingDays: number;
  decision?: { date: string; reviewer: AdminId; reason?: string };
};

type Seed = Pick<Submission, "name" | "status" | "idType" | "proofType" | "waitingDays"> & {
  assignedTo?: AdminId;
  flags?: ReviewFlag[];
  checked?: number;
  notes?: string[];
  decision?: Submission["decision"];
};

const seeds: Seed[] = [
  { name: "Isabel Mercado", status: "pending", idType: "passport", proofType: "tax-document", waitingDays: 2 },
  { name: "Theo Bautista", status: "pending", idType: "national-id", proofType: "utility-bill", waitingDays: 4, flags: ["duplicate-phone"] },
  { name: "Lia Villanueva", status: "pending", idType: "drivers-license", proofType: "authorization", waitingDays: 1 },
  { name: "Marco Reyes", status: "in-review", idType: "passport", proofType: "utility-bill", waitingDays: 3, assignedTo: "admin-1", checked: 3, notes: ["Confirmed the contact number."] },
  { name: "Ana Castillo", status: "in-review", idType: "national-id", proofType: "tax-document", waitingDays: 5, assignedTo: "admin-2", checked: 2, flags: ["name-mismatch"], notes: ["Check the name on the tax receipt."] },
  { name: "Gabriel Cruz", status: "approved", idType: "drivers-license", proofType: "tax-document", waitingDays: 7, assignedTo: "admin-3", checked: 5, decision: { date: "2026-11-23", reviewer: "admin-3" } },
  { name: "Sofia Ramos", status: "approved", idType: "passport", proofType: "authorization", waitingDays: 6, assignedTo: "admin-1", checked: 5, decision: { date: "2026-11-24", reviewer: "admin-1" } },
  { name: "Daniel Lim", status: "rejected", idType: "passport", proofType: "utility-bill", waitingDays: 8, assignedTo: "admin-2", checked: 1, flags: ["expired-id"], decision: { date: "2026-11-22", reviewer: "admin-2", reason: "The submitted passport has expired." } },
  { name: "Clara Mendoza", status: "rejected", idType: "national-id", proofType: "authorization", waitingDays: 7, assignedTo: "admin-3", checked: 2, decision: { date: "2026-11-23", reviewer: "admin-3", reason: "The authorization letter is unsigned." } },
];

export const adminSubmissions: Submission[] = seeds.map(({ name, checked = 0, notes = [], ...seed }, index) => ({
  ...seed,
  id: `submission-${index + 1}`,
  name,
  email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
  phone: `+1 202-555-01${String(index + 1).padStart(2, "0")}`,
  assignedTo: seed.assignedTo ?? null,
  checklist: Object.fromEntries(checklistItems.map((item, position) => [item, position < checked])) as Submission["checklist"],
  notes,
  notesCount: notes.length,
  flags: seed.flags ?? [],
}));
