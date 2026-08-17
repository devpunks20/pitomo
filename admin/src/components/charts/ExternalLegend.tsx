interface LegendItem {
  name: string;
  color: string;
  value?: number | string;
}

interface ExternalLegendProps {
  items: LegendItem[];
  /** Stack on narrow screens; wrap otherwise */
  className?: string;
}

export function ExternalLegend({ items, className }: ExternalLegendProps) {
  const visible = items.filter((it) => it.value == null || Number(it.value) !== 0 || items.length <= 4);
  return (
    <ul
      className={`flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[var(--color-muted)] ${className ?? ""}`}
    >
      {visible.map((it) => (
        <li key={it.name} className="inline-flex items-center gap-1.5 min-h-[28px]">
          <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: it.color }} />
          <span className="truncate max-w-[8rem]">{it.name}</span>
          {it.value != null && (
            <span className="tabular-nums text-[var(--color-fg)] font-medium">{it.value}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
