import { checklistLabels, type idLabels, type MemberStatus, type proofLabels, type ReviewFlag, type ReviewStatus } from "./admin-labels";
import type { StaffRole } from "./admin-roles";

export type StaffActivity = { description: string; date: string };
export type TeamMember = {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: StaffRole;
  status: MemberStatus;
  online: boolean;
  lastActiveAt: string | null;
  reviewsDone: number;
  activity: StaffActivity[];
  invite?: { sentAt: string; note: string };
  removed?: true;
};

export const mockAdmins: TeamMember[] = [
  { id: "admin-1", name: "Mara Santos", initials: "MS", email: "mara.santos@example.com", role: "admin", status: "active", online: true, lastActiveAt: "2026-11-26", reviewsDone: 12, activity: [] },
  { id: "admin-2", name: "Eli Navarro", initials: "EN", email: "eli.navarro@example.com", role: "reviewer", status: "active", online: true, lastActiveAt: "2026-11-27", reviewsDone: 8, activity: [] },
  { id: "admin-3", name: "Nina Flores", initials: "NF", email: "nina.flores@example.com", role: "admin", status: "active", online: false, lastActiveAt: "2026-11-25", reviewsDone: 10, activity: [] },
  { id: "admin-4", name: "Rafi Dela Cruz", initials: "RC", email: "rafi.cruz@example.com", role: "reviewer", status: "invited", online: false, lastActiveAt: null, reviewsDone: 0, activity: [], invite: { sentAt: "2026-11-27", note: "" } },
  { id: "admin-5", name: "Tess Ong", initials: "TO", email: "tess.ong@example.com", role: "reviewer", status: "deactivated", online: false, lastActiveAt: "2026-11-20", reviewsDone: 4, activity: [] },
];

export const demoStaff = { admin: mockAdmins[0], reviewer: mockAdmins[1] } satisfies Record<StaffRole, TeamMember>;
export type ChecklistItem = keyof typeof checklistLabels;
export const checklistItems = Object.keys(checklistLabels) as ChecklistItem[];

export const auditDocumentMetadata = {
  id: { fileName: "government-id.pdf", fileSize: "248 KB" },
  proof: { fileName: "property-proof.pdf", fileSize: "360 KB" },
} as const;

export const auditRejectionReasons: Readonly<Record<string, string>> = {
  "submission-7": "Incomplete authorization",
  "submission-8": "Expired ID",
  "submission-9": "Unsigned authorization",
};

export const auditNoteExamples: Readonly<Record<string, string>> = {
  "submission-6": "The applicant supplied a clear copy of the tax receipt. The name on the application matches the name on the receipt. The address also matches the property listing, and the applicant confirmed the contact information during the follow-up. No further documents were requested before approval.",
  "submission-7": "The replacement authorization letter includes the missing signature.",
};

export type Submission = {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: ReviewStatus;
  assignedTo: TeamMember["id"] | null;
  checklist: Record<ChecklistItem, boolean>;
  notes: string[];
  notesCount: number;
  flags: ReviewFlag[];
  idType: keyof typeof idLabels;
  proofType: keyof typeof proofLabels;
  waitingDays: number;
  decision?: { date: string; reviewer: TeamMember["id"]; reason?: string };
};

type Seed = Pick<Submission, "name" | "status" | "idType" | "proofType" | "waitingDays"> & {
  assignedTo?: TeamMember["id"];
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
