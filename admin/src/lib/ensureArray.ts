/** Coerce API values that should be arrays (legacy object maps, null, etc.). */
export function ensureArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value != null && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).map(([key, count]) => ({
      plan: key,
      count: Number(count) || 0,
    })) as T[];
  }
  return [];
}

export type TimeseriesPointRow = Record<string, unknown> & {
  date?: string;
  day?: string;
};

export function ensureTimeseriesPoints(value: unknown): TimeseriesPointRow[] {
  if (!Array.isArray(value)) return [];
  return value.map((p) => {
    const row = { ...(p as Record<string, unknown>) } as TimeseriesPointRow;
    if (row.date == null && row.day != null) {
      row.date = String(row.day);
    }
    return row;
  });
}
