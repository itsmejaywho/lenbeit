"use client";

import { useState, type ReactNode } from "react";
import { ChevronIcon } from "./icons";

type CollapsibleFilterGroupProps = {
  title: string;
  children: ReactNode;
  initiallyOpen?: boolean;
};

export function CollapsibleFilterGroup({ title, children, initiallyOpen = true }: CollapsibleFilterGroupProps) {
  const [open, setOpen] = useState(initiallyOpen);

  return (
    <section className="dashboard-filter-group">
      <button className="dashboard-filter-heading" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>{title}</span><ChevronIcon open={open} />
      </button>
      {open && <div className="dashboard-filter-options">{children}</div>}
    </section>
  );
}

type WorkspaceFilterCheckboxProps = {
  id?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  count?: number;
};

export function WorkspaceFilterCheckbox({ id, label, checked, onChange, count }: WorkspaceFilterCheckboxProps) {
  return (
    <label className="dashboard-filter-option" htmlFor={id}>
      <span><input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />{label}</span>
      {count !== undefined && <span className="dashboard-filter-count">{count}</span>}
    </label>
  );
}
