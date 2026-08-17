import { chartTooltipStyle } from "../../design/chartTheme";

type PayloadItem = {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
};

interface ChartTooltipProps {
  active?: boolean;
  payload?: PayloadItem[];
  label?: string | number;
  valueFormatter?: (v: number | string) => string;
}

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = (v) => String(v),
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null;

  return (
    <div style={chartTooltipStyle} className="chart-tooltip">
      {label != null && label !== "" && (
        <div className="text-[var(--color-muted)] mb-1.5 font-medium">{label}</div>
      )}
      <ul className="space-y-1">
        {payload.map((p, i) => (
          <li key={String(p.dataKey ?? p.name ?? i)} className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: p.color ?? "var(--brand)" }}
            />
            <span className="text-[var(--color-muted)] truncate">{p.name}</span>
            <span className="ml-auto tabular-nums font-medium text-[var(--color-fg)]">
              {valueFormatter(p.value ?? 0)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
