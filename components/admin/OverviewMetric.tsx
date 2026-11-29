import Link from "next/link";
import { useId, type ReactNode } from "react";

type OverviewMetricProps = {
  label: string;
  value: ReactNode;
  support?: ReactNode;
  tooltip?: string;
} & ({ href: string; onClick?: never } | { href?: never; onClick?: () => void });

export function OverviewMetric({ label, value, support, tooltip, href, onClick }: OverviewMetricProps) {
  const id = useId();
  const content = <>
    <span className="overview-metric-label">{label}</span>
    <strong className="overview-metric-value">{value}</strong>
    {support && <span className="overview-metric-support">{support}</span>}
    {tooltip && <span id={id} role="tooltip" className="overview-metric-tooltip">{tooltip}</span>}
  </>;

  if (href) return <Link className="overview-metric-card" href={href}>{content}</Link>;
  if (onClick) return <button className="overview-metric-card" type="button" onClick={onClick} aria-describedby={tooltip ? id : undefined}>{content}</button>;
  return <div className="overview-metric-card">{content}</div>;
}
