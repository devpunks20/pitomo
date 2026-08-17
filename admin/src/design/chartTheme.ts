import type { CSSProperties } from "react";
import { prefersReducedMotion } from "./motion";

export const chartColors = {
  brand: "var(--brand)",
  brandInk: "var(--brand-ink)",
  brandSoft: "var(--brand-soft)",
  brand2: "var(--brand-2)",
  ink: "var(--ink)",
  muted: "var(--ink-muted)",
  border: "var(--stroke)",
  surface: "var(--bg-2)",
  ok: "var(--ok)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  info: "var(--info)",
  /** Hex fallbacks for SVG fills that need concrete color stops */
  brandHex: "#7c3aed",
  brand2Hex: "#a78bfa",
  lilacHex: "#c4b5fd",
  inkSoftHex: "#5c6170",
  okHex: "#2ec994",
  warnHex: "#e0a040",
  dangerHex: "#f0717a",
  pinkHex: "#e8a0c0",
  infoHex: "#6b93f0",
} as const;

export const SCAN_STATUS_COLORS: Record<string, string> = {
  pending: chartColors.warnHex,
  processing: chartColors.brand2Hex,
  completed: chartColors.okHex,
  failed: chartColors.dangerHex,
};

/** @deprecated use SCAN_STATUS_COLORS */
export const STATUS_COLORS: Record<string, string> = {
  Queued: chartColors.brandHex,
  Running: chartColors.brand2Hex,
  Completed: chartColors.okHex,
  Failed: chartColors.dangerHex,
  Partial: chartColors.warnHex,
  Cancelled: chartColors.inkSoftHex,
};

export const SERIES_COLORS = [
  chartColors.brandHex,
  chartColors.brand2Hex,
  chartColors.okHex,
  chartColors.pinkHex,
  chartColors.warnHex,
  chartColors.infoHex,
] as const;

export const SEVERITY_COLORS: Record<string, string> = {
  critical: chartColors.dangerHex,
  high: "#e07a5f",
  medium: chartColors.warnHex,
  low: chartColors.brand2Hex,
  info: chartColors.infoHex,
};

export const chartTooltipStyle: CSSProperties = {
  backgroundColor: "var(--color-surface)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  color: "var(--color-fg)",
  boxShadow: "0 12px 28px color-mix(in srgb, #000 14%, transparent)",
  padding: "8px 12px",
  fontSize: 12,
};

export const chartAxisTick = {
  fill: "var(--color-muted)",
  fontSize: 11,
};

export function chartAnimationProps() {
  if (prefersReducedMotion()) {
    return { isAnimationActive: false as const };
  }
  return {
    isAnimationActive: true as const,
    animationDuration: 650,
    animationEasing: "ease-out" as const,
  };
}

export function shortDateLabel(iso: string | undefined): string {
  if (!iso) return "";
  return iso.slice(5, 10).replace("-", ".");
}

/** Sparse X-axis ticks so date labels never overlap on timeseries charts. */
export function xAxisTickProps(pointCount: number, isMobile: boolean) {
  const maxLabels = isMobile ? 4 : 7;
  const interval =
    pointCount <= maxLabels ? 0 : Math.max(0, Math.ceil(pointCount / maxLabels) - 1);
  return {
    interval: interval as number | "preserveStartEnd",
    minTickGap: isMobile ? 36 : 48,
  };
}
