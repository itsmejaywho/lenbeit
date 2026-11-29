import type { ReactNode } from "react";

type ThreeColumnWorkspaceProps = {
  className?: string;
  filters: ReactNode;
  children: ReactNode;
  detail?: ReactNode;
};

export function ThreeColumnWorkspace({ className, filters, children, detail }: ThreeColumnWorkspaceProps) {
  return (
    <div className={`dashboard-rooms-layout${className ? ` ${className}` : ""}`}>
      {filters}
      {children}
      {detail}
    </div>
  );
}
