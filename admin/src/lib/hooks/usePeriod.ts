import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { getDefaultPeriod } from "../dates";

export type PeriodPreset = "7" | "30" | "90" | "custom";
export type Granularity = "day" | "week";

function isIsoDate(v: string | null): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

function inferPreset(from: string, to: string, defaultDays: number, forceCustom: boolean): PeriodPreset {
  if (forceCustom) return "custom";
  for (const days of [7, 30, 90] as const) {
    const range = getDefaultPeriod(days);
    if (range.from === from && range.to === to) return String(days) as PeriodPreset;
  }
  const def = getDefaultPeriod(defaultDays);
  if (def.from === from && def.to === to) return String(defaultDays) as PeriodPreset;
  return "custom";
}

/**
 * Period state synced to `?from=&to=&g=` for shareable Home/Analytics views.
 * `custom=1` forces the custom preset UI even when the range matches a shortcut.
 */
export function usePeriod(defaultDays: number = 30) {
  const [searchParams, setSearchParams] = useSearchParams();

  const { from, to, granularity, presetDays } = useMemo(() => {
    const def = getDefaultPeriod(defaultDays);
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");
    const gParam = searchParams.get("g");
    const forceCustom = searchParams.get("custom") === "1";
    const from = isIsoDate(fromParam) ? fromParam : def.from;
    const to = isIsoDate(toParam) ? toParam : def.to;
    const granularity: Granularity = gParam === "week" ? "week" : "day";
    const presetDays = inferPreset(from, to, defaultDays, forceCustom);
    return { from, to, granularity, presetDays };
  }, [searchParams, defaultDays]);

  const write = useCallback(
    (next: {
      from: string;
      to: string;
      granularity?: Granularity;
      custom?: boolean;
    }) => {
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          p.set("from", next.from);
          p.set("to", next.to);
          const g = next.granularity ?? granularity;
          if (g === "week") p.set("g", "week");
          else p.delete("g");
          if (next.custom) p.set("custom", "1");
          else p.delete("custom");
          return p;
        },
        { replace: true },
      );
    },
    [setSearchParams, granularity],
  );

  const setPreset = useCallback(
    (days: PeriodPreset) => {
      if (days === "custom") {
        write({ from, to, custom: true });
        return;
      }
      const range = getDefaultPeriod(Number(days));
      write({ from: range.from, to: range.to, custom: false });
    },
    [from, to, write],
  );

  const setCustom = useCallback(
    (nextFrom: string, nextTo: string) => {
      write({ from: nextFrom, to: nextTo, custom: true });
    },
    [write],
  );

  const setGranularity = useCallback(
    (g: Granularity) => {
      write({
        from,
        to,
        granularity: g,
        custom: presetDays === "custom",
      });
    },
    [from, to, presetDays, write],
  );

  return {
    from,
    to,
    granularity,
    presetDays,
    setPreset,
    setCustom,
    setGranularity,
  };
}
