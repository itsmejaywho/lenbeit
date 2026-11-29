"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { auditTimestamp, isRemovedAuditActor, newestAuditFirst } from "../../lib/admin-audit";
import { adminAuditPath, auditActionCopy, auditActionLabel, auditRoleLabels, statusLabels } from "../../lib/admin-labels";
import { queueHref } from "../../lib/admin-review";
import { can } from "../../lib/admin-roles";
import { Dropdown } from "../ui/Dropdown";
import { useAdminQueue } from "./AdminQueueContext";
import { AuditDetails } from "./AuditDetails";

const pageSize = 20;
const emptyFilters = { q: "", person: "", action: "", outcome: "", from: "", to: "" };
type Filters = typeof emptyFilters;
type Option = { id: string; label: string };
const all = { id: "", label: "All" };
const actionOptions: Option[] = [all, ...Object.entries(auditActionCopy).map(([id, { label }]) => ({ id, label }))];
const outcomeOptions: Option[] = [all, { id: "approved", label: statusLabels.approved }, { id: "rejected", label: statusLabels.rejected }];
const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" });

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value ? value : "";
}

function validOption(value: string | null, options: readonly Option[]) {
  return options.find(({ id }) => id === value)?.id ?? "";
}

function filterHref(filters: Filters, page = 1) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  if (page > 1) params.set("page", String(page));
  return params.size ? `${adminAuditPath}?${params}` : adminAuditPath;
}

function AuditFilters({ filters, people, apply }: { filters: Filters; people: Option[]; apply: (filters: Filters) => void }) {
  const [draft, setDraft] = useState(filters);
  const [dateError, setDateError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setDateError("The end date must be on or after the start date.");
      const field = event.currentTarget.elements.namedItem("to");
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    setDateError("");
    apply({ ...draft, q: draft.q.trim() });
  }

  const dropdowns = [
    { key: "person", label: "Person", options: people },
    { key: "action", label: "Action", options: actionOptions },
    { key: "outcome", label: "Outcome", options: outcomeOptions },
  ] as const;

  return (
    <form className="audit-filters" aria-label="Audit filters" onSubmit={submit}>
      <div className="audit-field">
        <label htmlFor="audit-search">Search</label>
        <input id="audit-search" type="search" placeholder="Landlord or staff name" value={draft.q} onChange={(event) => setDraft({ ...draft, q: event.target.value })} />
      </div>
      {dropdowns.map(({ key, label, options }) => (
        <div className="audit-field audit-filter-choice" key={key}>
          <label htmlFor={`audit-${key}`}>{label}</label>
          <Dropdown id={`audit-${key}`} palette items={options} value={draft[key]}
            aria-label={`${label}, ${options.find(({ id }) => id === draft[key])?.label ?? "All"}`}
            onChange={(value) => setDraft({ ...draft, [key]: value })} />
        </div>
      ))}
      {(["from", "to"] as const).map((key) => (
        <div className="audit-field audit-filter-date" key={key}>
          <label htmlFor={`audit-${key}`}>{key === "from" ? "From" : "To"}</label>
          <input id={`audit-${key}`} name={key} type="date" value={draft[key]} aria-describedby="audit-date-error"
            aria-invalid={key === "to" && Boolean(dateError)} onChange={(event) => {
              setDraft({ ...draft, [key]: event.target.value });
              setDateError("");
            }} />
        </div>
      ))}
      <div className="audit-filter-buttons">
        <button type="submit" className="button button-dark">Apply</button>
        <button type="button" className="button button-outline" onClick={() => { setDraft(emptyFilters); setDateError(""); apply(emptyFilters); }}>Clear</button>
      </div>
      <p id="audit-date-error" className="audit-date-error" aria-live="polite">{dateError}</p>
    </form>
  );
}

export function AuditPage() {
  const { user, members, auditEntries } = useAdminQueue();
  const params = useSearchParams();
  const router = useRouter();
  const [exportMessage, setExportMessage] = useState("");
  const queryString = params.toString();
  const lastQuery = useRef(queryString);
  const pageBody = useRef<HTMLElement>(null);
  const results = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (lastQuery.current === queryString) return;
    lastQuery.current = queryString;
    if (pageBody.current) pageBody.current.scrollTop = 0;
    results.current?.focus({ preventScroll: true });
  }, [queryString]);

  const filters = {
    q: params.get("q")?.trim() ?? "",
    person: params.get("person") ?? "",
    action: validOption(params.get("action"), actionOptions),
    outcome: validOption(params.get("outcome"), outcomeOptions),
    from: validDate(params.get("from") ?? ""),
    to: validDate(params.get("to") ?? ""),
  };

  if (!can(user, "view_audit_log")) return null;

  // TODO: GET /api/admin/audit-log must check view_audit_log and apply filters and pagination on the server.
  // TODO: Return IP addresses only to admins, including in exports.
  const showIp = user.role === "admin";
  const peopleById = new Map<string, string>();
  for (const member of members) peopleById.set(member.id, member.removed ? `${member.name} (removed)` : member.name);
  for (const entry of auditEntries) {
    if (isRemovedAuditActor(entry, members) && !peopleById.has(entry.actorId)) peopleById.set(entry.actorId, `${entry.actorName} (removed)`);
  }
  if (filters.person && !peopleById.has(filters.person)) peopleById.set(filters.person, "Unknown person");
  const people = [all, ...Array.from(peopleById, ([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label))];
  const query = filters.q.toLowerCase();
  const matching = auditEntries.filter((entry) => {
    if (query && ![entry.targetName, entry.actorName].some((name) => name.toLowerCase().includes(query))) return false;
    if (filters.person && entry.actorId !== filters.person) return false;
    if (filters.action && entry.action !== filters.action) return false;
    if (filters.outcome && entry.action !== filters.outcome) return false;
    if (!filters.from && !filters.to) return true;
    const day = dateFormatter.format(new Date(entry.createdAt));
    return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  }).sort(newestAuditFirst);
  const requestedPage = Number(params.get("page"));
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const visible = matching.slice((page - 1) * pageSize, page * pageSize);

  return (
    <main ref={pageBody} className="admin-review-detail audit-page">
      <header className="audit-heading">
        <div><h1>Audit log</h1><p>A record of review and subscription actions. Entries cannot be edited or deleted.</p></div>
        {showIp && <div className="audit-export">
          {/* TODO: Make exports admin-only, limit the amount exported, and audit each export. */}
          <button type="button" className="button button-outline" onClick={() => setExportMessage("Coming soon.")}>Export CSV</button>
          <span role="status" aria-live="polite">{exportMessage}</span>
        </div>}
      </header>

      <AuditFilters key={filterHref(filters)} filters={filters} people={people} apply={(value) => router.push(filterHref(value), { scroll: false })} />
      <p ref={results} className="audit-results" role="status" tabIndex={-1} aria-live="polite">Showing {matching.length} of {auditEntries.length} entries</p>

      {visible.length === 0 ? <p className="audit-empty">No entries match your filters.</p> : (
        <table className="audit-table" role="table" aria-label="Audit entries">
          <thead role="rowgroup"><tr role="row">
            <th scope="col" role="columnheader">When</th>
            <th scope="col" role="columnheader">Person</th>
            <th scope="col" role="columnheader">Action</th>
            <th scope="col" role="columnheader">Landlord</th>
            <th scope="col" role="columnheader">Details</th>
            {showIp && <th scope="col" role="columnheader">IP</th>}
          </tr></thead>
          <tbody role="rowgroup">
            {visible.map((entry) => {
              const initials = entry.actorName.split(/\s+/).slice(0, 2).map((name) => name[0]).join("");
              return (
                <tr key={entry.id} role="row">
                  <td role="cell"><span className="audit-cell-label" aria-hidden="true">When</span><time dateTime={entry.createdAt}>{auditTimestamp(entry.createdAt)}</time></td>
                  <td role="cell"><span className="audit-cell-label" aria-hidden="true">Person</span><div className="audit-person">
                    <span className="admin-initial" aria-hidden="true">{initials}</span>
                    <div>{entry.actorName}{isRemovedAuditActor(entry, members) && <span className="admin-muted"> (removed)</span>}
                      <span className="audit-person-role">{auditRoleLabels[entry.actorRole]}</span>
                    </div>
                  </div></td>
                  <td role="cell"><span className="audit-cell-label" aria-hidden="true">Action</span><span className="admin-chip audit-action" data-action={entry.action}>{auditActionLabel(entry)}</span></td>
                  <td role="cell"><span className="audit-cell-label" aria-hidden="true">Landlord</span><Link className="admin-text-link" href={queueHref("", entry.targetId)}>{entry.targetName}</Link></td>
                  <td role="cell" className="audit-entry-detail"><span className="audit-cell-label" aria-hidden="true">Details</span>
                    <AuditDetails entry={entry} />
                  </td>
                  {showIp && <td role="cell"><span className="audit-cell-label" aria-hidden="true">IP</span><span className="audit-ip">{entry.ip}</span></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {pageCount > 1 && <nav className="audit-pagination" aria-label="Audit pages">
        {page > 1 ? <Link className="button button-outline" href={filterHref(filters, page - 1)} scroll={false}>Previous</Link>
          : <button className="button button-outline" type="button" disabled>Previous</button>}
        <span aria-live="polite">Page {page} of {pageCount}</span>
        {page < pageCount ? <Link className="button button-outline" href={filterHref(filters, page + 1)} scroll={false}>Next</Link>
          : <button className="button button-outline" type="button" disabled>Next</button>}
      </nav>}
    </main>
  );
}
