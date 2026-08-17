import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type FilterDef,
  type FilterValue,
  countActiveFilters,
  parseFiltersFromSearchParams,
  serializeFilters,
} from "../filters";

type Options = {
  debounceMs?: number;
  onFiltersChange?: () => void;
  /** When set, hydrate filters from this query string once defs are ready / key changes. */
  hydrateKey?: string;
  searchParams?: string | URLSearchParams;
};

function filterValuesEqual(a: FilterValue, b: FilterValue): boolean {
  if (a === b) return true;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a !== typeof b) return false;
  if (typeof a === "string") return a === b;
  if (typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(ao), ...Object.keys(bo)]);
    for (const k of keys) {
      if (ao[k] !== bo[k]) return false;
    }
    return true;
  }
  return false;
}

function isEmpty(value: FilterValue): boolean {
  if (value === undefined || value === "") return true;
  return false;
}

export function useTableFilters(defs: FilterDef[], opts?: Options) {
  const debounceMs = opts?.debounceMs ?? 350;
  const onChangeRef = useRef(opts?.onFiltersChange);
  onChangeRef.current = opts?.onFiltersChange;
  const searchParams = opts?.searchParams;
  const hydrateKey = opts?.hydrateKey;

  const [state, setState] = useState<Record<string, FilterValue>>({});
  const [debouncedState, setDebouncedState] = useState<Record<string, FilterValue>>({});
  const lastHydrateKeyRef = useRef<string | null>(null);

  const textKeys = useMemo(
    () => new Set(defs.filter((d) => d.type === "text").map((d) => d.key)),
    [defs],
  );

  // Hydrate from URL once meta/defs are ready (and again when hydrateKey / resource changes).
  useEffect(() => {
    if (defs.length === 0 || searchParams == null) return;
    const key = hydrateKey ?? "";
    if (lastHydrateKeyRef.current === key) return;
    lastHydrateKeyRef.current = key;
    const parsed = parseFiltersFromSearchParams(defs, searchParams);
    startTransition(() => {
      setState(parsed);
      setDebouncedState(parsed);
    });
  }, [defs, hydrateKey, searchParams]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedState((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const k of textKeys) {
          if (state[k] !== prev[k]) {
            next[k] = state[k];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, debounceMs);
    return () => clearTimeout(t);
  }, [state, textKeys, debounceMs]);

  const merged = useMemo(() => {
    const m: Record<string, FilterValue> = {};
    for (const k of Object.keys(state)) {
      m[k] = textKeys.has(k) ? debouncedState[k] : state[k];
    }
    for (const k of Object.keys(debouncedState)) {
      if (textKeys.has(k) && !(k in m)) m[k] = debouncedState[k];
    }
    return m;
  }, [state, debouncedState, textKeys]);

  const prevQPRef = useRef<Record<string, string>>({});
  const queryParams = useMemo(() => {
    const next = serializeFilters(defs, merged);
    const prev = prevQPRef.current;
    const prevKeys = Object.keys(prev);
    const nextKeys = Object.keys(next);
    if (prevKeys.length === nextKeys.length && nextKeys.every((k) => prev[k] === next[k])) {
      return prev;
    }
    prevQPRef.current = next;
    return next;
  }, [defs, merged]);

  const stateRef = useRef(state);
  stateRef.current = state;

  const setFilter = useCallback(
    (key: string, value: FilterValue) => {
      if (filterValuesEqual(stateRef.current[key], value)) return;
      const updater = (prev: Record<string, FilterValue>) => {
        const next = { ...prev };
        if (isEmpty(value)) {
          delete next[key];
        } else {
          next[key] = value;
        }
        return next;
      };
      startTransition(() => {
        setState(updater);
        if (!textKeys.has(key)) {
          setDebouncedState(updater);
        }
        onChangeRef.current?.();
      });
    },
    [textKeys],
  );

  const resetFilters = useCallback(() => {
    startTransition(() => {
      setState({});
      setDebouncedState({});
      onChangeRef.current?.();
    });
  }, []);

  const activeCount = useMemo(() => countActiveFilters(merged), [merged]);

  return {
    filters: state,
    setFilter,
    resetFilters,
    activeCount,
    queryParams,
  };
}
