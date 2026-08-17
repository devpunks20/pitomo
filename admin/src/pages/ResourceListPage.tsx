import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Columns3,
  Check,
  Copy,
  Inbox,
  Download,
  FileSpreadsheet,
} from "lucide-react";
import * as api from "../api";
import { FilterBar } from "../components/ui/FilterBar";
import { PAGE_SIZE_OPTIONS, Pagination } from "../components/ui/Pagination";
import { SkeletonTable, SkeletonCard } from "../components/ui/Skeleton";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { Checkbox } from "../components/ui/Checkbox";
import { buildFiltersFromMeta, fieldDisplayName } from "../lib/filters";
import { formatDt } from "../lib/dates";
import { useTableFilters } from "../lib/hooks/useTableFilters";
import { useIsMobile } from "../lib/hooks/useIsMobile";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n";
import type { FieldSpec } from "../types";

const ADMIN_LINK_SELF = "<self>";
const linkCellClass = "text-[var(--brand-ink)] hover:underline";
const DATETIME_TYPES = new Set(["datetime", "date", "timestamptz", "timestamp"]);
const HARD_BULK_DELETE = new Set([
  "users",
  "user_sessions",
  "login_tokens",
  "pets",
  "passport_scans",
  "vaccinations",
  "treatments",
  "operations",
]);
const PAGE_SIZE_KEY = "pitomo-admin:list-page-size";

function readStoredPageSize(): number {
  try {
    const raw = localStorage.getItem(PAGE_SIZE_KEY);
    const n = raw ? Number(raw) : NaN;
    if ((PAGE_SIZE_OPTIONS as readonly number[]).includes(n)) return n;
  } catch {
    /* ignore */
  }
  return 20;
}

function rowId(row: Record<string, unknown>, resource?: string): string | null {
  if (row.id !== null && row.id !== undefined && row.id !== "") {
    return String(row.id);
  }
  if (resource === "login_tokens") {
    return row.token != null && row.token !== "" ? String(row.token) : null;
  }
  return null;
}

function formatListCellPlain(v: unknown, fieldType?: string): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (fieldType && DATETIME_TYPES.has(fieldType) && typeof v === "string") {
    return formatDt(v);
  }
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return !!target.closest(
    "a, button, input, label, select, textarea, [data-no-row-nav], [role='checkbox']",
  );
}

function recordPath(resource: string, id: string): string {
  return `/r/${resource}/${encodeURIComponent(id)}`;
}

function ColumnPicker({
  resource,
  allFields,
  visibleNames,
  onChange,
}: {
  resource: string;
  allFields: FieldSpec[];
  visibleNames: string[];
  onChange: (names: string[]) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const toggle = (name: string) => {
    const next = visibleNames.includes(name)
      ? visibleNames.filter((n) => n !== name)
      : [...visibleNames, name];
    if (next.length === 0) return;
    onChange(next);
    localStorage.setItem(`pitomo-admin:list-cols:${resource}`, JSON.stringify(next));
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label={t("list.columns")}
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-10"
      >
        <Columns3 className="w-4 h-4" />
        {t("list.columns")}
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-50 w-56 max-h-72 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg p-2 space-y-0.5">
          {allFields.map((f) => {
            const active = visibleNames.includes(f.name);
            return (
              <button
                key={f.name}
                type="button"
                onClick={() => toggle(f.name)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[var(--color-surface2)] text-left min-h-9"
              >
                <Checkbox
                  checked={active}
                  onChange={() => toggle(f.name)}
                  onClick={(e) => e.stopPropagation()}
                  tabIndex={-1}
                  aria-hidden
                />
                <span className="truncate">{fieldDisplayName(f)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CopyIdButton({ id }: { id: string }) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      data-no-row-nav
      title={t("list.copy_id")}
      aria-label={t("list.copy_id")}
      className="shrink-0 p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-9 min-w-9 inline-flex items-center justify-center"
      onClick={(e) => {
        e.stopPropagation();
        void navigator.clipboard.writeText(id).then(() => {
          setCopied(true);
          showToast(t("record.copied"), "ok");
          setTimeout(() => setCopied(false), 1600);
        });
      }}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function ListEmptyState() {
  const { t } = useI18n();
  return (
    <div className="empty-state rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]">
      <Inbox className="w-8 h-8 mx-auto mb-3 text-[var(--color-muted)] opacity-70" aria-hidden />
      <p className="text-[var(--color-fg)] font-medium">{t("list.empty")}</p>
      <p className="text-sm text-[var(--color-muted)] mt-1">{t("list.empty_hint")}</p>
    </div>
  );
}

function renderLinkedListCell(
  f: FieldSpec,
  resource: string,
  row: Record<string, unknown>,
  v: unknown,
): ReactNode {
  const display = formatListCellPlain(v, f.type);
  if (display === null) return "—";
  const lr = f.link_resource?.trim();
  if (!lr) return display;

  if (lr === ADMIN_LINK_SELF) {
    const id = rowId(row, resource);
    if (!id) return display;
    return (
      <Link className={linkCellClass} to={recordPath(resource, id)}>
        {display}
      </Link>
    );
  }

  const idPart = encodeURIComponent(String(v));
  if (!idPart || idPart === "0") return display;
  return (
    <Link className={linkCellClass} to={`/r/${lr}/${idPart}`}>
      {display}
    </Link>
  );
}

export function ResourceListPage() {
  const { resource } = useParams<{ resource: string }>();
  const location = useLocation();
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const { showToast, showError } = useToast();
  const { t } = useI18n();
  const searchRef = useRef<HTMLInputElement>(null);

  const metaQ = useQuery({ queryKey: ["meta"], queryFn: () => api.getMeta() });
  const meta = metaQ.data?.resources.find((r) => r.name === resource);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(readStoredPageSize);
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [ordering, setOrdering] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "xlsx" | null>(null);

  const supportsBulkDelete = !!resource && HARD_BULK_DELETE.has(resource);

  const defaultFieldNames = useMemo(() => {
    if (!meta) return [];
    const defaults = meta.fields.filter((f) => f.list_default);
    return (defaults.length > 0 ? defaults : meta.fields).map((f) => f.name);
  }, [meta]);

  const [visibleCols, setVisibleCols] = useState<string[]>([]);

  useEffect(() => {
    if (!resource || !meta) return;
    const stored = localStorage.getItem(`pitomo-admin:list-cols:${resource}`);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as string[];
        const validNames = new Set(meta.fields.map((f) => f.name));
        const filtered = parsed.filter((n) => validNames.has(n));
        if (filtered.length > 0) {
          setVisibleCols(filtered);
          return;
        }
      } catch {
        /* ignore */
      }
    }
    setVisibleCols(defaultFieldNames);
  }, [resource, meta, defaultFieldNames]);

  const visibleFields = useMemo(() => {
    if (!meta) return [];
    const nameSet = new Set(visibleCols);
    return meta.fields.filter((f) => nameSet.has(f.name));
  }, [meta, visibleCols]);

  const filterDefs = useMemo(() => (meta ? buildFiltersFromMeta(meta.fields) : []), [meta]);
  const { filters, setFilter, resetFilters, activeCount, queryParams: filterQP } = useTableFilters(
    filterDefs,
    {
      onFiltersChange: () => setPage(1),
      hydrateKey: `${resource ?? ""}|${location.search}`,
      searchParams: location.search,
    },
  );

  useEffect(() => {
    const tmr = setTimeout(() => setQ(qInput), 350);
    return () => clearTimeout(tmr);
  }, [qInput]);

  const filterQPKey = useMemo(() => JSON.stringify(filterQP), [filterQP]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [resource, page, pageSize, q, ordering, filterQPKey]);

  useEffect(() => {
    setPage(1);
    setOrdering("");
    setQInput("");
    setQ("");
  }, [resource]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) {
        return;
      }
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const listParams = useMemo(() => {
    const p: Record<string, string> = {
      page: String(page),
      page_size: String(pageSize),
    };
    if (q) p.q = q;
    if (ordering) p.ordering = ordering;
    Object.entries(filterQP).forEach(([k, v]) => {
      if (v) p[k] = v;
    });
    return p;
  }, [page, pageSize, q, ordering, filterQP]);

  const listQ = useQuery({
    queryKey: ["list", resource, listParams],
    queryFn: () => api.listRecords(resource!, listParams),
    enabled: !!resource && !!meta,
  });

  const bulkDeleteMut = useMutation({
    mutationFn: (ids: Array<string | number>) => api.bulkDelete(resource!, ids),
    onSuccess: async (data) => {
      showToast(`${t("list.bulk_delete")}: ${data.deleted}`, "ok");
      setSelectedIds(new Set());
      setBulkConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["list", resource] });
    },
    onError: (e: Error) => {
      showError(e);
      setBulkConfirmOpen(false);
    },
  });

  const toggleOrdering = useCallback((field: string) => {
    startTransition(() => {
      setOrdering((prev) => {
        if (prev === field) return `-${field}`;
        if (prev === `-${field}`) return "";
        return field;
      });
      setPage(1);
    });
  }, []);

  const openRecord = useCallback(
    (id: string) => {
      if (!resource) return;
      nav(recordPath(resource, id));
    },
    [nav, resource],
  );

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setPage(1);
    try {
      localStorage.setItem(PAGE_SIZE_KEY, String(size));
    } catch {
      /* ignore */
    }
  }, []);

  const runExport = useCallback(
    async (format: "csv" | "xlsx") => {
      if (!resource || exporting) return;
      setExporting(format);
      try {
        const { filename, blob } = await api.exportRecords(resource, listParams, format);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(t("list.export_ok", { format: format === "csv" ? "CSV" : "Excel" }), "ok");
      } catch (e) {
        showError(e);
      } finally {
        setExporting(null);
      }
    },
    [resource, exporting, listParams, showToast, showError, t],
  );

  const results = (listQ.data?.results ?? []) as Record<string, unknown>[];
  const total = listQ.data?.count ?? 0;

  const pageIDs = useMemo(() => {
    return results.map((r) => rowId(r, resource)).filter((id): id is string => id != null);
  }, [results, resource]);

  const selectionBusy =
    listQ.isFetching || bulkDeleteMut.isPending;
  const allOnPageSelected = pageIDs.length > 0 && pageIDs.every((id) => selectedIds.has(id));
  /** Selection UI whenever rows expose ids via rowId() — not gated on read_only. */
  const showSelection = pageIDs.length > 0;
  const allowBulkActions = supportsBulkDelete;

  const toggleSelectAll = useCallback(() => {
    setSelectedIds((prev) => {
      const allSelected = pageIDs.length > 0 && pageIDs.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) pageIDs.forEach((id) => next.delete(id));
      else pageIDs.forEach((id) => next.add(id));
      return next;
    });
  }, [pageIDs]);

  const toggleSelectRow = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  if (metaQ.isPending || !resource) {
    return <SkeletonTable />;
  }
  if (metaQ.isError) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
        <p className="text-[var(--color-danger)] mb-3">{(metaQ.error as Error).message}</p>
        <button type="button" onClick={() => metaQ.refetch()} className="btn-primary">
          {t("common.retry")}
        </button>
      </div>
    );
  }
  if (!meta) {
    return <p className="text-[var(--color-danger)]">{t("list.unknown", { resource })}</p>;
  }

  const selectedN = selectedIds.size;
  const showBulkBar = selectedN > 0 && allowBulkActions;

  const bulkConfirmTitle = "confirm.bulk_title";
  const bulkConfirmBody = "confirm.bulk_body";
  const bulkActionLabel = "list.bulk_delete";
  const bulkActionBusyLabel = "list.bulk_deleting";

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => nav("/")}
            className="text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)] mb-1"
          >
            {t("list.back_home")}
          </button>
          <h1 className="text-2xl font-semibold font-display">{meta.label}</h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={!!exporting || listQ.isPending}
            onClick={() => void runExport("csv")}
            aria-label={t("list.export_csv")}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-10 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting === "csv" ? t("list.exporting") : t("list.export_csv")}
          </button>
          <button
            type="button"
            disabled={!!exporting || listQ.isPending}
            onClick={() => void runExport("xlsx")}
            aria-label={t("list.export_xlsx")}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-fg)] hover:bg-[var(--color-surface2)] min-h-10 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exporting === "xlsx" ? t("list.exporting") : t("list.export_xlsx")}
          </button>
          <ColumnPicker
            resource={resource}
            allFields={meta.fields}
            visibleNames={visibleCols}
            onChange={setVisibleCols}
          />
          {!meta.read_only && (
            <Link to={`/r/${resource}/new`} className="btn-primary !min-h-10 !px-4 !py-2 text-sm">
              <Plus className="w-4 h-4" />
              {t("list.create")}
            </Link>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
        <FilterBar
          defs={filterDefs}
          filters={filters}
          setFilter={setFilter}
          activeCount={activeCount}
          onReset={() => {
            resetFilters();
            setOrdering("");
            setQInput("");
            setQ("");
          }}
          search={{
            value: qInput,
            onChange: (v) => {
              setQInput(v);
              setPage(1);
            },
            placeholder: t("filters.search"),
            inputRef: searchRef,
          }}
        />
      </div>

      {showBulkBar && (
        <div className="admin-bulk-bar flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-[var(--color-border)] px-3 py-2 shadow-sm">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[var(--color-muted)] text-xs sm:text-sm">
              {t("list.selected", { n: selectedN })}
            </span>
            {showSelection && pageIDs.length > 0 && (
              <button
                type="button"
                disabled={selectionBusy}
                onClick={toggleSelectAll}
                className="text-xs text-[var(--brand-ink)] hover:underline min-h-8"
              >
                {allOnPageSelected ? t("list.clear_selection") : t("list.select_all_page")}
              </button>
            )}
          </div>
          <div className="flex flex-row flex-wrap gap-1.5 w-full sm:w-auto">
            {supportsBulkDelete && (
              <button
                type="button"
                disabled={bulkDeleteMut.isPending}
                onClick={() => setBulkConfirmOpen(true)}
                className="btn-danger-sm"
              >
                <Trash2 />
                {bulkDeleteMut.isPending ? t(bulkActionBusyLabel) : t(bulkActionLabel)}
              </button>
            )}
          </div>
        </div>
      )}

      {listQ.isError && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-center">
          <p className="text-[var(--color-danger)] mb-3">{(listQ.error as Error).message}</p>
          <button type="button" onClick={() => listQ.refetch()} className="btn-primary">
            {t("common.retry")}
          </button>
        </div>
      )}

      <div role="region" aria-busy={listQ.isPending} aria-label={meta.label}>
        {listQ.isPending ? (
          isMobile ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : (
            <SkeletonTable cols={visibleFields.length} />
          )
        ) : isMobile ? (
          <MobileCards
            results={results}
            fields={visibleFields}
            resource={resource}
            selectedIds={selectedIds}
            selectionBusy={selectionBusy}
            onToggleRow={toggleSelectRow}
            showSelection={showSelection}
            onOpen={openRecord}
          />
        ) : (
          <DesktopTable
            results={results}
            fields={visibleFields}
            resource={resource}
            ordering={ordering}
            onToggleOrdering={toggleOrdering}
            selectedIds={selectedIds}
            selectionBusy={selectionBusy}
            allOnPageSelected={allOnPageSelected}
            onToggleAll={toggleSelectAll}
            onToggleRow={toggleSelectRow}
            showSelection={showSelection}
            onOpen={openRecord}
          />
        )}
      </div>

      {!listQ.isPending && total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onChange={setPage}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <ConfirmModal
        open={bulkConfirmOpen}
        title={t(bulkConfirmTitle)}
        description={t(bulkConfirmBody, {
          n: selectedN,
        })}
        confirmLabel={t("common.delete")}
        tone="danger"
        busy={bulkDeleteMut.isPending}
        onConfirm={() => bulkDeleteMut.mutate(Array.from(selectedIds))}
        onCancel={() => setBulkConfirmOpen(false)}
      />
    </div>
  );
}

function MobileCards({
  results,
  fields,
  resource,
  selectedIds,
  selectionBusy,
  onToggleRow,
  showSelection,
  onOpen,
}: {
  results: Record<string, unknown>[];
  fields: FieldSpec[];
  resource: string;
  selectedIds: Set<string>;
  selectionBusy: boolean;
  onToggleRow: (id: string) => void;
  showSelection: boolean;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  if (results.length === 0) {
    return <ListEmptyState />;
  }
  return (
    <div className="space-y-2">
      {results.map((row, idx) => {
        const id = rowId(row, resource);
        const deleted = row.deleted_at != null && row.deleted_at !== "";
        const openable = !!id;

        const onCardClick = (e: ReactMouseEvent) => {
          if (!id || isInteractiveTarget(e.target)) return;
          onOpen(id);
        };

        const onCardKey = (e: ReactKeyboardEvent) => {
          if (!id || e.key !== "Enter" || isInteractiveTarget(e.target)) return;
          e.preventDefault();
          onOpen(id);
        };

        return (
          <div
            key={id ?? idx}
            className="admin-list-card rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 space-y-1.5"
            data-row-nav={openable ? "" : undefined}
            role={openable ? "link" : undefined}
            tabIndex={openable ? 0 : undefined}
            onClick={onCardClick}
            onKeyDown={onCardKey}
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--color-border)]">
              {id && showSelection ? (
                <label
                  data-no-row-nav
                  className="flex items-center gap-2 cursor-pointer min-h-10 py-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    disabled={selectionBusy}
                    checked={selectedIds.has(id)}
                    onChange={() => onToggleRow(id)}
                  />
                  <span className="text-xs text-[var(--color-muted)] truncate font-mono">#{id}</span>
                </label>
              ) : (
                <span className="text-xs text-[var(--color-muted)] truncate font-mono">
                  #{id ?? "—"}
                </span>
              )}
              <div className="flex items-center gap-1" data-no-row-nav>
                {deleted && <span className="badge badge-deleted">{t("badge.deleted")}</span>}
                {id && <CopyIdButton id={id} />}
                {id && (
                  <Link
                    className="text-[var(--brand-ink)] text-sm whitespace-nowrap px-2 py-1.5 min-h-9 inline-flex items-center"
                    to={recordPath(resource, id)}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t("list.open")}
                  </Link>
                )}
              </div>
            </div>
            {fields.map((f) => (
              <div key={f.name} className="flex justify-between text-sm gap-2 min-h-8 items-center">
                <span className="text-[var(--color-muted)] shrink-0">{fieldDisplayName(f)}</span>
                <span className="text-right truncate">
                  {renderLinkedListCell(f, resource, row, row[f.name])}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function SortIcon({ field, ordering }: { field: string; ordering: string }) {
  if (ordering === field) return <ArrowUp className="w-3.5 h-3.5 text-[var(--color-accent)]" />;
  if (ordering === `-${field}`) return <ArrowDown className="w-3.5 h-3.5 text-[var(--color-accent)]" />;
  return <ArrowUpDown className="w-3.5 h-3.5 opacity-0 group-hover:opacity-50" />;
}

function DesktopTable({
  results,
  fields,
  resource,
  ordering,
  onToggleOrdering,
  selectedIds,
  selectionBusy,
  allOnPageSelected,
  onToggleAll,
  onToggleRow,
  showSelection,
  onOpen,
}: {
  results: Record<string, unknown>[];
  fields: FieldSpec[];
  resource: string;
  ordering: string;
  onToggleOrdering: (field: string) => void;
  selectedIds: Set<string>;
  selectionBusy: boolean;
  allOnPageSelected: boolean;
  onToggleAll: () => void;
  onToggleRow: (id: string) => void;
  showSelection: boolean;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="admin-table-scroll rounded-xl border border-[var(--color-border)]">
      <table className="admin-table w-full text-sm min-w-[640px]">
        <thead className="bg-[var(--color-surface2)] text-left text-[var(--color-muted)]">
          <tr>
            {showSelection && (
              <th className="px-3 py-2 font-medium border-b border-[var(--color-border)] w-10">
                <label className="flex items-center cursor-pointer min-h-9 min-w-9 justify-center">
                  <Checkbox
                    disabled={selectionBusy}
                    checked={allOnPageSelected}
                    onChange={onToggleAll}
                    aria-label={t("list.select_all_page")}
                  />
                </label>
              </th>
            )}
            {fields.map((f) => {
              const ariaSort =
                ordering === f.name ? "ascending" : ordering === `-${f.name}` ? "descending" : "none";
              return (
                <th
                  key={f.name}
                  className="px-3 py-2 font-medium border-b border-[var(--color-border)] font-display text-xs tracking-wide uppercase"
                  aria-sort={ariaSort}
                >
                  <button
                    type="button"
                    className="group inline-flex items-center gap-1 select-none hover:text-[var(--color-accent)]"
                    onClick={() => onToggleOrdering(f.name)}
                  >
                    {fieldDisplayName(f)}
                    <SortIcon field={f.name} ordering={ordering} />
                  </button>
                </th>
              );
            })}
            <th className="px-3 py-2 font-medium border-b border-[var(--color-border)] w-28" />
          </tr>
        </thead>
        <tbody>
          {results.length === 0 ? (
            <tr>
              <td colSpan={fields.length + (showSelection ? 2 : 1)} className="p-0">
                <ListEmptyState />
              </td>
            </tr>
          ) : (
            results.map((row, idx) => {
              const id = rowId(row, resource);
              const deleted = row.deleted_at != null && row.deleted_at !== "";
              const openable = !!id;

              const onRowClick = (e: ReactMouseEvent) => {
                if (!id || isInteractiveTarget(e.target)) return;
                onOpen(id);
              };

              const onRowKey = (e: ReactKeyboardEvent) => {
                if (!id || e.key !== "Enter" || isInteractiveTarget(e.target)) return;
                e.preventDefault();
                onOpen(id);
              };

              return (
                <tr
                  key={id ?? idx}
                  className="border-b border-[var(--color-border)]"
                  style={{ height: "var(--admin-table-row-h)" }}
                  data-row-nav={openable ? "" : undefined}
                  tabIndex={openable ? 0 : undefined}
                  onClick={onRowClick}
                  onKeyDown={onRowKey}
                >
                  {showSelection && (
                    <td className="px-3 py-2 align-middle" data-no-row-nav>
                      {id ? (
                        <label className="flex items-center justify-center min-w-[2.5rem] min-h-9 py-1 cursor-pointer">
                          <Checkbox
                            disabled={selectionBusy}
                            checked={selectedIds.has(id)}
                            onChange={() => onToggleRow(id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                        </label>
                      ) : (
                        "—"
                      )}
                    </td>
                  )}
                  {fields.map((f) => (
                    <td key={f.name} className="px-3 py-2 align-middle">
                      {renderLinkedListCell(f, resource, row, row[f.name])}
                    </td>
                  ))}
                  <td className="px-3 py-2 align-middle" data-no-row-nav>
                    <div className="flex items-center gap-0.5 justify-end">
                      {deleted && <span className="badge badge-deleted">{t("badge.deleted")}</span>}
                      {id && <CopyIdButton id={id} />}
                      {id && (
                        <Link
                          className="text-[var(--brand-ink)] text-sm whitespace-nowrap px-2 py-1.5"
                          to={recordPath(resource, id)}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {t("list.open")}
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ResourceListPage;
