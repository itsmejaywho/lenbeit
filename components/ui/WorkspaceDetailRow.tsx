import type { ReactNode } from "react";
import { ChevronRightIcon } from "./icons";

type WorkspaceDetailRowProps = {
  title: string;
  subtitle?: string;
  icon: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export function WorkspaceDetailRow({ title, subtitle, icon, open, onToggle, children }: WorkspaceDetailRowProps) {
  return (
    <section className="dashboard-detail-row">
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span className="dashboard-detail-row-icon">{icon}</span>
        <span className="dashboard-detail-row-copy"><strong>{title}</strong>{subtitle !== undefined && <small>{subtitle}</small>}</span>
        <ChevronRightIcon className={open ? "is-open" : ""} />
      </button>
      {open && <div className="dashboard-detail-row-content">{children}</div>}
    </section>
  );
}
