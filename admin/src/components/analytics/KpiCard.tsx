import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Sparkline } from "./Sparkline";

interface KpiCardProps {
  icon?: ReactNode;
  label: string;
  value: string | number;
  change?: { value: number; label: string };
  sparklineData?: number[];
  tone?: "default" | "accent" | "success" | "warning" | "danger";
  /** Deep-link to a filtered list / ops page */
  to?: string;
  className?: string;
  style?: CSSProperties;
}

const toneClasses: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  default: "text-[var(--color-fg)]",
  accent: "text-[var(--brand-ink)]",
  success: "text-[var(--ok)]",
  warning: "text-[var(--warn)]",
  danger: "text-[var(--danger)]",
};

const toneBar: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  default: "var(--brand)",
  accent: "var(--brand)",
  success: "var(--ok)",
  warning: "var(--warn)",
  danger: "var(--danger)",
};

export function KpiCard({
  icon,
  label,
  value,
  change,
  sparklineData,
  tone = "default",
  to,
  className,
  style,
}: KpiCardProps) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-[var(--color-muted)] shrink-0">{icon}</span>}
          <span className="text-sm text-[var(--color-muted)] truncate">{label}</span>
        </div>
        {change && (
          <span
            className={`text-xs font-medium shrink-0 ${change.value >= 0 ? "text-[var(--ok)]" : "text-[var(--danger)]"}`}
          >
            {change.value >= 0 ? "+" : ""}
            {change.value}
            {change.label && ` ${change.label}`}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2 mt-2 min-w-0">
        <div className={`text-2xl font-semibold tabular-nums ${toneClasses[tone]} truncate`}>
          {value}
        </div>
        {sparklineData && sparklineData.length > 1 && (
          <Sparkline data={sparklineData} positive={change ? change.value >= 0 : undefined} />
        )}
      </div>
    </>
  );

  const baseClass = [
    "admin-kpi kpi-card rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4",
    "animate-fade-up",
    to ? "kpi-card--link block focus-visible:outline-none" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const mergedStyle = {
    ...style,
    ["--kpi-tone" as string]: toneBar[tone],
  };

  if (to) {
    return (
      <Link to={to} className={baseClass} style={mergedStyle}>
        {body}
      </Link>
    );
  }

  return (
    <div className={baseClass} style={mergedStyle}>
      {body}
    </div>
  );
}
