"use client";

// Cards can only be assigned or unassigned here. Decisions require a reviewer's checklist and confirmation on the review page.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { flagLabels, idLabels, proofLabels, reviewStatuses, statusLabels, type ReviewStatus } from "../../lib/admin-labels";
import { checklistItems, type Submission } from "../../lib/admin-placeholder";
import { byLongestWait, completedChecks, isOwnSubmission, queueHref } from "../../lib/admin-review";
import { Dropdown } from "../ui/Dropdown";
import { StatusChip } from "../ui/StatusChip";
import { BoxIcon, EyeIcon, FilterIcon, ListIcon, SearchIcon, UserIcon } from "../ui/icons";
import { useAdminQueue } from "./AdminQueueContext";
import { ReviewCard, type ReviewCardOptions } from "./ReviewCard";
import { ReviewDecisionSummary } from "./ReviewDecisionSummary";

const blankFilters = { idType: "", proofType: "", flag: "", waiting: "" };
const showOptions = { flags: "Flags", waiting: "Waiting time", checklist: "Checklist progress" } as const;

const mobileQuery = "(width < 768px)";
function subscribeMobile(listener: () => void) {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function BoardColumns({ submissions, query, options, notify }: {
  submissions: Submission[];
  query: string;
  options: ReviewCardOptions;
  notify: (message: string, submissionId?: string) => void;
}) {
  const mobile = useSyncExternalStore(subscribeMobile, () => window.matchMedia(mobileQuery).matches, () => false);
  const columns = reviewStatuses.map((status) => ({ status, items: submissions.filter((item) => item.status === status) }));
  const [selected, setSelected] = useState<ReviewStatus | null>(null);
  const active = selected ?? columns.find(({ items }) => items.length)?.status ?? "pending";
  const tabRefs = useRef<Partial<Record<ReviewStatus, HTMLButtonElement>>>({});
  const id = useId();

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = reviewStatuses.length - 1;
    const next = event.key === "ArrowRight" ? (index + 1) % reviewStatuses.length
      : event.key === "ArrowLeft" ? (index + last) % reviewStatuses.length
      : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    setSelected(reviewStatuses[next]);
    tabRefs.current[reviewStatuses[next]]?.focus();
  }

  return (
    <>
      <div className="admin-lane-tabs" role="tablist" aria-label="Verification status">
        {columns.map(({ status, items }, index) => (
          <button key={status} type="button" role="tab" id={`${id}-tab-${status}`} aria-controls={`${id}-lane-${status}`}
            aria-selected={active === status} tabIndex={active === status ? 0 : -1}
            ref={(element) => { if (element) tabRefs.current[status] = element; }}
            onClick={() => setSelected(status)} onKeyDown={(event) => onTabKey(event, index)}>
            <span>{statusLabels[status]}</span><span>{items.length}</span>
          </button>
        ))}
      </div>
      <div className="admin-board-columns">
        {columns.map(({ status, items }) => (
          <section className="admin-board-column" key={status} data-active={status === active} id={`${id}-lane-${status}`}
            role={mobile ? "tabpanel" : undefined} tabIndex={mobile ? 0 : undefined} aria-labelledby={`${id}-${mobile ? "tab" : "heading"}-${status}`}>
            <h2 className="admin-column-heading" data-status={status} id={`${id}-heading-${status}`}>
              <span aria-hidden="true" />{statusLabels[status]}<b>{items.length}</b>
            </h2>
            <ul role="list" aria-labelledby={`${id}-heading-${status}`} className="admin-column-list">
              {items.map((submission) => <ReviewCard key={submission.id} submission={submission} query={query} options={options} notify={notify} />)}
              {items.length === 0 && <li className="admin-column-empty">Nothing waiting</li>}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export function ReviewBoard() {
  const params = useSearchParams();
  const query = params.toString();
  const view = params.get("view") === "list" ? "list" : "board";
  const queue = params.get("queue") ?? "all";
  const { submissions, members, user, setReviewSequence } = useAdminQueue();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(blankFilters);
  const [mine, setMine] = useState(false);
  const [options, setOptions] = useState<ReviewCardOptions>({ flags: true, waiting: true, checklist: true });
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { setReviewSequence(null); }, [setReviewSequence]);
  const activeFilters = Object.values(filters).filter((value) => value !== "").length;
  const term = search.trim().toLowerCase();
  const phoneTerm = /^[+\d\s().-]+$/.test(term) ? term.replace(/\D/g, "") : "";
  const oldestFirst = [...submissions].sort(byLongestWait);
  const oldestPending = oldestFirst.find((item) => item.status === "pending" && !item.assignedTo && !isOwnSubmission(item, user));
  const visible = oldestFirst.filter((item) => {
    if (Object.hasOwn(statusLabels, queue) && item.status !== queue) return false;
    if (Object.hasOwn(flagLabels, queue) && !item.flags.some((flag) => flag === queue)) return false;
    if (term && ![item.name, item.email, item.phone].some((field) => field.toLowerCase().includes(term))
      && !(phoneTerm && item.phone.replace(/\D/g, "").includes(phoneTerm))) return false;
    if (mine && item.assignedTo !== user.id) return false;
    if (filters.idType && item.idType !== filters.idType) return false;
    if (filters.proofType && item.proofType !== filters.proofType) return false;
    if (filters.flag === "none" ? item.flags.length > 0 : filters.flag && !item.flags.some((flag) => flag === filters.flag)) return false;
    return !filters.waiting || item.waitingDays > Number(filters.waiting);
  });

  function viewHref(nextView: "board" | "list") {
    const next = new URLSearchParams(query);
    next.set("view", nextView);
    return queueHref(next.toString());
  }

  function notify(text: string, submissionId?: string) {
    setMessage(text);
    if (!submissionId) return;
    requestAnimationFrame(() => {
      const link = document.getElementById(`review-card-${submissionId}`);
      (link?.getClientRects().length ? link : heading.current)?.focus();
    });
  }

  const filterFields = [
    { key: "idType", label: "ID type", choices: idLabels },
    { key: "proofType", label: "Proof type", choices: proofLabels },
    { key: "flag", label: "Flag", choices: { ...flagLabels, none: "No flags" } },
  ] as const;

  return (
    <main className="admin-queue">
      <div className="admin-queue-heading">
        <h1 ref={heading} tabIndex={-1}>Landlord verification</h1>
        {oldestPending
          ? <Link className="button button-dark admin-review-next" href={queueHref(query, oldestPending.id)}>Review next</Link>
          : <button className="button button-dark admin-review-next" type="button" disabled>Review next</button>}
      </div>
      <nav className="admin-view-tabs" aria-label="Queue view">
        <Link href={viewHref("board")} aria-current={view === "board" ? "page" : undefined}><BoxIcon />Board</Link>
        <Link href={viewHref("list")} aria-current={view === "list" ? "page" : undefined}><ListIcon />List</Link>
      </nav>
      <div className="admin-queue-tools">
        <label className="admin-search">
          <SearchIcon /><span className="sr-only">Search by name, email, or phone</span>
          <input type="search" placeholder="Search name, email, or phone" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <div className="admin-queue-actions">
          <Dropdown className="admin-tool-dropdown" variant="inline" palette aria-label="Filters" trigger={<span className="admin-tool-label"><FilterIcon /> Filters{activeFilters > 0 && ` (${activeFilters})`}</span>}
            panel={<div className="admin-filter-panel">
              {filterFields.map(({ key, label, choices }) => (
                <label key={key}>{label}
                  <select value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}>
                    <option value="">Any</option>
                    {Object.entries(choices).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </label>
              ))}
              <label>Waited more than (days)
                <input type="number" min="0" step="1" value={filters.waiting} onChange={(event) => {
                  const { value, valueAsNumber } = event.target;
                  if (value === "" || (Number.isInteger(valueAsNumber) && valueAsNumber >= 0)) setFilters({ ...filters, waiting: value });
                }} />
              </label>
              <button className="admin-reset-filters" type="button" disabled={activeFilters === 0} onClick={() => setFilters(blankFilters)}>Clear filters</button>
            </div>}
          />
          <button type="button" className="button button-outline admin-me" aria-pressed={mine} onClick={() => setMine(!mine)}><UserIcon /> Me</button>
          <Dropdown className="admin-tool-dropdown" variant="inline" placement="bottom-end" palette aria-label="Show" trigger={<span className="admin-tool-label"><EyeIcon /> Show</span>}
            panel={<div className="admin-show-panel">
              {(Object.keys(showOptions) as (keyof ReviewCardOptions)[]).map((key) => (
                <label key={key}><input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} />{showOptions[key]}</label>
              ))}
            </div>}
          />
        </div>
      </div>
      <span className="sr-only" role="status">{message}</span>
      {view === "board" ? <BoardColumns key={queue} submissions={visible} query={query} options={options} notify={notify} /> : (
        <div className="admin-list-scroll">
          <table className="admin-review-table">
            <caption className="sr-only">Landlord verification submissions</caption>
            <thead><tr><th scope="col">Landlord</th><th scope="col">Status</th><th scope="col">Assignee</th>{options.waiting && <th scope="col" className="admin-table-number">Waiting</th>}{options.checklist && <th scope="col" className="admin-table-number">Checklist</th>}</tr></thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <th scope="row"><Link href={queueHref(query, item.id)}>{item.name}</Link>
                    {options.flags && item.flags.map((flag) => <span className="admin-chip admin-chip-flag" key={flag}>{flagLabels[flag]}</span>)}
                  </th>
                  <td><StatusChip status={item.status} label={statusLabels[item.status]} />{item.decision && <ReviewDecisionSummary submission={item} compact />}</td>
                  <td>{members.find(({ id }) => id === item.assignedTo)?.name ?? "Unassigned"}</td>
                  {options.waiting && <td className="admin-table-number">{item.waitingDays}d</td>}
                  {options.checklist && <td className="admin-table-number">{completedChecks(item)}/{checklistItems.length}</td>}
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={3 + Number(options.waiting) + Number(options.checklist)}>No submissions match.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
