interface LegendItem {
  name: string;
  color: string;
  value?: number | string;
}

interface ExternalLegendProps {
  items: LegendItem[];
  className?: string;
  stacked?: boolean;
}

export function ExternalLegend({ items, className, stacked }: ExternalLegendProps) {
  const visible = items.filter((it) => it.value == null || Number(it.value) !== 0 || items.length <= 4);
  return (
    <ul
      className={`text-xs text-[var(--color-muted)] ${
        stacked ? "flex flex-col gap-2" : "flex flex-wrap gap-x-3 gap-y-1.5"
      } ${className ?? ""}`}
    >
      {visible.map((it) => (
        <li key={it.name} className="inline-flex items-center gap-1.5 min-h-[28px]">
          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: it.color }} />
          <span className={`truncate ${stacked ? "min-w-0 flex-1" : "max-w-[8rem]"}`}>{it.name}</span>
          {it.value != null && (
            <span className="tabular-nums text-[var(--color-fg)] font-medium shrink-0">{it.value}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
