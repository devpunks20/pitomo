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
    value: Number(bd[field]) || 0,
  })).filter((d) => d.value > 0);
}

export function scanBreakdownLegendItems(
  bd: ScanBreakdown,
  t: (key: string) => string,
  formatValue: (n: number) => string,
): { status: string; name: string; color: string; value: string }[] {
  const items = scanBreakdownItems(bd, t);
  const total = items.reduce((sum, d) => sum + d.value, 0);
  return items.map((d) => {
    const count = formatValue(d.value);
    const value =
      total > 0 ? `${count} (${Math.round((d.value / total) * 100)}%)` : count;
    return {
      status: d.status,
      name: d.name,
      color: scanStatusColor(d.status),
      value,
    };
  });
}

export function scanStatusColor(status: string): string {
  return SCAN_STATUS_COLORS[status] ?? chartColors.brandHex;
}
