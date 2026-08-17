import { SCAN_STATUS_COLORS, chartColors } from "../design/chartTheme";

export type ScanBreakdown = {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
};

const STATUS_FIELDS = [
  { status: "pending", field: "pending" as const },
  { status: "processing", field: "processing" as const },
  { status: "completed", field: "completed" as const },
  { status: "failed", field: "failed" as const },
] as const;

export function scanBreakdownItems(
  bd: ScanBreakdown,
  t: (key: string) => string,
): { status: string; name: string; value: number }[] {
  return STATUS_FIELDS.map(({ status, field }) => ({
    status,
    name: t(`scan.${status}`),
    value: bd[field],
  })).filter((d) => d.value > 0);
}

export function scanStatusColor(status: string): string {
  return SCAN_STATUS_COLORS[status] ?? chartColors.brandHex;
}
