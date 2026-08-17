import type { FieldSpec } from "../types";

export interface FilterDef {
  field: string;
  key: string;
  type: "text" | "number" | "date_range" | "bool";
  label: string;
  defaultOp?: string;
  showOpSelector?: boolean;
  placeholder?: string;
}

export type FilterValue =
  | string
  | { from?: string; to?: string }
  | { value: string; op: string }
  | string[]
  | undefined;

export function fieldDisplayName(f: { name: string; label?: string }): string {
  const t = f.label?.trim();
  if (t) return t;
  const h = f.name.replace(/_/g, " ");
  if (!h) return f.name;
  return h.charAt(0).toUpperCase() + h.slice(1);
}

export function buildFiltersFromMeta(fields: FieldSpec[]): FilterDef[] {
  return fields
    .filter((f) => f.filterable)
    .map((f) => ({
      field: f.name,
      key: f.name,
      label: f.label,
      type: (f.type === "bool"
        ? "bool"
        : f.type === "number"
          ? "number"
          : f.type === "datetime" || f.type === "date"
            ? "date_range"
            : "text") as FilterDef["type"],
      placeholder: f.label,
    }));
}

const FILTER_OPS = new Set([
  "exact",
  "icontains",
  "gte",
  "lte",
  "gt",
  "lt",
  "in",
  "isnull",
  "startswith",
  "endswith",
]);

function isOpValue(val: FilterValue): val is { value: string; op: string } {
  return typeof val === "object" && val != null && !Array.isArray(val) && "op" in val;
}

function isDateRangeValue(val: FilterValue): val is { from?: string; to?: string } {
  return typeof val === "object" && val != null && !Array.isArray(val) && "from" in val;
}

export function serializeFilters(
  defs: FilterDef[],
  state: Record<string, FilterValue>,
): Record<string, string> {
  const params: Record<string, string> = {};
  for (const def of defs) {
    const val = state[def.key];
    if (val === undefined || val === "") continue;

    if (def.type === "text") {
      if (isOpValue(val)) {
        const v = val.value?.trim();
        if (v) params[`${def.key}__${val.op || def.defaultOp || "icontains"}`] = v;
      } else {
        const op = def.defaultOp ?? "icontains";
        const v = String(val).trim();
        if (v) params[`${def.key}__${op}`] = v;
      }
    } else if (def.type === "number") {
      if (isOpValue(val)) {
        const v = val.value?.trim();
        if (v) params[`${def.key}__${val.op || "exact"}`] = v;
      } else {
        const v = String(val).trim();
        if (v) params[`${def.key}__${def.defaultOp ?? "exact"}`] = v;
      }
    } else if (def.type === "date_range") {
      if (isDateRangeValue(val)) {
        if (val.from) params[`${def.key}__gte`] = val.from;
        if (val.to) params[`${def.key}__lte`] = val.to;
      }
    } else if (def.type === "bool") {
      const v = String(val);
      if (v === "true" || v === "false") params[`${def.key}__exact`] = v;
    }
  }
  return params;
}

/**
 * Hydrate filter state from `?field__op=value` query keys (KPI / User 360 deep links).
 * Unknown fields/ops are ignored. Does not touch non-filter keys (`page`, `q`, …).
 */
export function parseFiltersFromSearchParams(
  defs: FilterDef[],
  search: string | URLSearchParams,
): Record<string, FilterValue> {
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  const byKey = new Map(defs.map((d) => [d.key, d]));
  const result: Record<string, FilterValue> = {};

  for (const [rawKey, rawVal] of params.entries()) {
    const sep = rawKey.lastIndexOf("__");
    if (sep <= 0) continue;
    const field = rawKey.slice(0, sep);
    const op = rawKey.slice(sep + 2);
    if (!FILTER_OPS.has(op)) continue;
    const def = byKey.get(field);
    if (!def) continue;
    const value = rawVal;

    if (def.type === "date_range") {
      const cur = isDateRangeValue(result[field])
        ? { ...(result[field] as { from?: string; to?: string }) }
        : {};
      if (op === "gte") cur.from = value;
      else if (op === "lte") cur.to = value;
      else continue;
      result[field] = cur;
    } else if (def.type === "number") {
      result[field] = { value, op };
    } else if (def.type === "bool") {
      if (value === "true" || value === "false") result[field] = value;
    } else if (def.type === "text") {
      // Preserve op from URL (e.g. status__exact) — default UI uses icontains.
      result[field] = { value, op };
    }
  }
  return result;
}

export function countActiveFilters(state: Record<string, FilterValue>): number {
  let count = 0;
  for (const val of Object.values(state)) {
    if (val === undefined || val === "") continue;
    if (typeof val === "object" && !Array.isArray(val)) {
      if ("from" in val && (val.from || val.to)) {
        count++;
        continue;
      }
      if ("op" in val && val.value?.trim()) {
        count++;
        continue;
      }
      continue;
    }
    if (Array.isArray(val) && val.length > 0) {
      count++;
      continue;
    }
    if (typeof val === "string" && val.trim()) count++;
  }
  return count;
}
