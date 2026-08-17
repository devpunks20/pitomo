import { memo, useCallback, useState, type Ref } from "react";
import { Search, Filter, X } from "lucide-react";
import type { FilterDef, FilterValue } from "../../lib/filters";
import { useIsMobile } from "../../lib/hooks/useIsMobile";
import { useI18n } from "../../i18n";
import { Select } from "./Select";

type Props = {
  defs: FilterDef[];
  filters: Record<string, FilterValue>;
  setFilter: (key: string, value: FilterValue) => void;
  activeCount: number;
  onReset: () => void;
  search?: {
    value: string;
    onChange: (v: string) => void;
    placeholder?: string;
    inputRef?: Ref<HTMLInputElement>;
  };
};

const COLLAPSE_THRESHOLD = 6;

export function FilterBar({ defs, filters, setFilter, activeCount, onReset, search }: Props) {
  const { t } = useI18n();
  const isMobile = useIsMobile();
  const collapsible = isMobile || defs.length > COLLAPSE_THRESHOLD;
  const [open, setOpen] = useState(!collapsible);
  const showPanel = !collapsible || open;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        {search && (
          <div className="relative flex-1 min-w-[12rem] max-w-sm">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted)] pointer-events-none"
              aria-hidden
            />
            <input
              ref={search.inputRef}
              id="admin-list-search"
              type="search"
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              placeholder={search.placeholder ?? t("filters.search")}
              autoComplete="off"
              className="w-full min-h-9 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-sm py-1.5 pl-9 pr-3 placeholder:text-[var(--color-muted)] focus:outline-none focus:border-[var(--color-accent)]"
            />
          </div>
        )}

        {collapsible && defs.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-[var(--color-border)] text-[var(--color-fg)] bg-[var(--color-surface)] min-h-9"
          >
            <Filter className="w-3.5 h-3.5" />
            {open ? t("filters.hide") : t("filters.show")}
            {activeCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 rounded-full bg-[var(--color-accent)] text-[#14151c] text-[10px] font-semibold px-1">
                {activeCount}
              </span>
            )}
          </button>
        )}

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)] transition-colors min-h-9 px-2"
          >
            <X className="w-3 h-3" />
            {t("filters.reset")}
          </button>
        )}
      </div>

      {showPanel && defs.length > 0 && (
        <div className="flex flex-wrap gap-3 items-end">
          {defs.map((def) => (
            <MemoFilterControl key={def.key} def={def} value={filters[def.key]} setFilter={setFilter} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterControl({
  def,
  value,
  setFilter,
}: {
  def: FilterDef;
  value: FilterValue;
  setFilter: (key: string, value: FilterValue) => void;
}) {
  const onChange = useCallback((v: FilterValue) => setFilter(def.key, v), [setFilter, def.key]);

  switch (def.type) {
    case "text":
      return <TextFilterInline def={def} value={value} onChange={onChange} />;
    case "number":
      return <NumberFilterInline def={def} value={value} onChange={onChange} />;
    case "date_range":
      return <DateRangeFilterInline def={def} value={value} onChange={onChange} />;
    case "bool":
      return <BoolFilterInline def={def} value={(value as string) ?? ""} onChange={onChange} />;
    default:
      return null;
  }
}

const MemoFilterControl = memo(FilterControl);

function TextFilterInline({
  def,
  value,
  onChange,
}: {
  def: FilterDef;
  value: FilterValue;
  onChange: (v: FilterValue) => void;
}) {
  const textVal =
    typeof value === "object" && value && "op" in value
      ? (value as { value: string; op: string }).value ?? ""
      : (value as string) ?? "";
  const preservedOp =
    typeof value === "object" && value && "op" in value
      ? (value as { value: string; op: string }).op
      : undefined;

  return (
    <label className="flex flex-col gap-0.5 min-w-[10rem]">
      <span className="text-xs text-[var(--color-muted)]">{def.label}</span>
      <input
        type="text"
        value={textVal}
        onChange={(e) => {
          const v = e.target.value;
          if (!v) return onChange(undefined);
          // Keep URL-hydrated op (e.g. exact) while the operator edits the value.
          if (preservedOp) onChange({ value: v, op: preservedOp });
          else onChange(v);
        }}
        placeholder={def.placeholder}
        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs px-2.5 py-1.5 min-h-9"
      />
    </label>
  );
}

const NUM_OPS = [
  { value: "exact", label: "=" },
  { value: "gte", label: "≥" },
  { value: "lte", label: "≤" },
  { value: "gt", label: ">" },
  { value: "lt", label: "<" },
] as const;

function NumberFilterInline({
  def,
  value,
  onChange,
}: {
  def: FilterDef;
  value: FilterValue;
  onChange: (v: FilterValue) => void;
}) {
  const numVal =
    typeof value === "object" && value && "op" in value
      ? (value as { value: string; op: string })
      : { value: (value as string) ?? "", op: def.defaultOp ?? "exact" };

  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-xs text-[var(--color-muted)]">{def.label}</span>
      <div className="flex gap-1">
        {def.showOpSelector !== false && (
          <Select
            value={numVal.op}
            onChange={(e) => onChange({ ...numVal, op: e.target.value })}
            className="admin-select-op !min-h-9"
            aria-label={def.label}
          >
            {NUM_OPS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
        <input
          type="number"
          value={numVal.value}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) return onChange(undefined);
            onChange({ value: v, op: numVal.op });
          }}
          placeholder={def.placeholder}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs px-2.5 py-1.5 w-24 min-h-9"
        />
      </div>
    </label>
  );
}

function BoolFilterInline({
  def,
  value,
  onChange,
}: {
  def: FilterDef;
  value: string;
  onChange: (v: FilterValue) => void;
}) {
  const { t } = useI18n();
  const opts = [
    { v: "", label: t("filters.all") },
    { v: "true", label: t("filters.yes") },
    { v: "false", label: t("filters.no") },
  ];

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-[var(--color-muted)]">{def.label}</span>
      <div className="flex gap-0.5">
        {opts.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v || undefined)}
            className={`px-2.5 py-1.5 rounded-lg text-xs border min-h-9 ${
              value === o.v
                ? "border-[var(--color-accent)] text-[var(--brand-ink)] bg-[var(--brand-soft)]"
                : "border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DateRangeFilterInline({
  def,
  value,
  onChange,
}: {
  def: FilterDef;
  value: FilterValue;
  onChange: (v: FilterValue) => void;
}) {
  const range =
    typeof value === "object" && value && "from" in value
      ? (value as { from?: string; to?: string })
      : { from: "", to: "" };

  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-[var(--color-muted)]">{def.label}</span>
      <div className="flex items-center gap-1.5 flex-wrap">
        <input
          type="date"
          value={range.from ?? ""}
          onChange={(e) => {
            const r = { from: e.target.value || undefined, to: range.to || undefined };
            if (!r.from && !r.to) return onChange(undefined);
            onChange(r);
          }}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs px-2 py-1.5 w-[8.5rem] min-h-9"
          title="From"
        />
        <span className="text-[var(--color-muted)] text-xs">—</span>
        <input
          type="date"
          value={range.to ?? ""}
          min={range.from || undefined}
          onChange={(e) => {
            const r = { from: range.from || undefined, to: e.target.value || undefined };
            if (!r.from && !r.to) return onChange(undefined);
            onChange(r);
          }}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-fg)] text-xs px-2 py-1.5 w-[8.5rem] min-h-9"
          title="To"
        />
      </div>
    </div>
  );
}

export default FilterBar;
