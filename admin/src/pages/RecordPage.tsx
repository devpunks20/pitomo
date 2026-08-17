import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { Copy, ExternalLink, Check } from "lucide-react";
import { Breadcrumbs } from "../components/ui/Breadcrumbs";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { SkeletonBlock } from "../components/ui/Skeleton";
import { formatDt } from "../lib/dates";
import { fieldDisplayName } from "../lib/filters";
import * as api from "../api";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../i18n";
import type { FieldSpec } from "../types";

function isFieldReadOnly(f: FieldSpec, mode: "create" | "edit"): boolean {
  if (f.read_only) return true;
  if (mode === "create" && f.read_only_create) return true;
  if (mode === "edit" && f.read_only_update) return true;
  return false;
}

function coerceNumberValue(v: unknown): unknown {
  if (v === null || v === undefined) return v;
  if (typeof v === "number") return Number.isFinite(v) ? v : v;
  if (typeof v === "string") {
    const t = v.trim();
    if (t === "") return null;
    const n = Number(t);
    if (!Number.isNaN(n)) return n;
  }
  return v;
}

function buildWritablePayload(
  fields: FieldSpec[],
  form: Record<string, unknown>,
  mode: "create" | "edit",
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (isFieldReadOnly(f, mode)) continue;
    if (!(f.name in form)) continue;
    if (f.name === "created_at" || f.name === "updated_at") continue;
    let val = form[f.name];
    if (f.type === "number") val = coerceNumberValue(val);
    out[f.name] = val;
  }
  return out;
}

function normalizeRecordForm(
  fields: FieldSpec[],
  row: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...row };
  for (const f of fields) {
    if (f.type !== "number" || !(f.name in next)) continue;
    next[f.name] = coerceNumberValue(next[f.name]);
  }
  return next;
}

function RelatedChips({
  resource,
  form,
  fields,
}: {
  resource: string;
  form: Record<string, unknown>;
  fields: FieldSpec[];
}) {
  const { t } = useI18n();
  const chips: { label: string; to: string }[] = [];

  for (const f of fields) {
    if (!f.link_resource || f.link_resource === "<self>") continue;
    const raw = form[f.name];
    if (raw == null || raw === "") continue;
    chips.push({
      label: `${fieldDisplayName(f)} · ${String(raw)}`,
      to: `/r/${f.link_resource}/${encodeURIComponent(String(raw))}`,
    });
  }

  const fkHints: { field: string; res: string; labelKey: string }[] = [
    { field: "user_id", res: "users", labelKey: "record.link_user" },
    { field: "pet_id", res: "pets", labelKey: "record.link_pet" },
    { field: "scan_id", res: "passport_scans", labelKey: "record.link_scan" },
  ];
  for (const hint of fkHints) {
    if (resource === hint.res) continue;
    if (fields.some((f) => f.name === hint.field && f.link_resource)) continue;
    const raw = form[hint.field];
    if (raw == null || raw === "") continue;
    chips.push({
      label: `${t(hint.labelKey)} · ${String(raw)}`,
      to: `/r/${hint.res}/${encodeURIComponent(String(raw))}`,
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <span className="text-xs text-[var(--color-muted)] self-center mr-1">{t("record.related")}</span>
      {chips.map((c) => (
        <Link key={c.to} to={c.to} className="related-chip">
          {c.label}
        </Link>
      ))}
    </div>
  );
}

function CopyWidget({ value }: { value: string }) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      showToast(t("record.copied"), "ok");
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-sm text-[var(--color-fg)] break-all">{value || "—"}</span>
      {value && (
        <button
          type="button"
          onClick={handleCopy}
          className="shrink-0 p-1 rounded hover:bg-[var(--color-surface2)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
          aria-label={t("record.copied")}
        >
          {copied ? <Check className="w-4 h-4 text-[var(--ok)]" /> : <Copy className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
}

function UrlWidget({ value }: { value: string }) {
  if (!value) return <span className="text-[var(--color-muted)]">—</span>;
  return (
    <a
      href={value}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-[var(--brand-ink)] hover:underline text-sm break-all"
    >
      {value}
      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
    </a>
  );
}

function JsonViewerWidget({ value }: { value: unknown }) {
  const formatted = useMemo(() => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") {
      try {
        return JSON.stringify(JSON.parse(value), null, 2);
      } catch {
        return value;
      }
    }
    return JSON.stringify(value, null, 2);
  }, [value]);

  if (!formatted) return <span className="text-[var(--color-muted)]">—</span>;

  return (
    <details className="w-full">
      <summary className="cursor-pointer text-sm text-[var(--brand-ink)] hover:underline select-none">
        JSON ({formatted.split("\n").length} lines)
      </summary>
      <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--color-surface2)] border border-[var(--color-border)] p-3 font-mono text-xs text-[var(--color-fg)]">
        {formatted}
      </pre>
    </details>
  );
}

function fieldInput(
  f: FieldSpec,
  value: unknown,
  onChange: (v: unknown) => void,
  mode: "create" | "edit",
) {
  const ro = isFieldReadOnly(f, mode);

  if (ro) {
    if (f.name === "id" || f.name === "token") {
      return <span className="text-[var(--color-muted)]">{String(value ?? "—")}</span>;
    }
    if (f.widget === "copy") return <CopyWidget value={String(value ?? "")} />;
    if (f.widget === "url") return <UrlWidget value={String(value ?? "")} />;
    if (f.widget === "json_viewer") return <JsonViewerWidget value={value} />;

    const isDatetime = f.type === "datetime";
    const display =
      value === null || value === undefined || value === ""
        ? "—"
        : isDatetime && typeof value === "string"
          ? formatDt(value)
          : typeof value === "object"
            ? JSON.stringify(value)
            : String(value);
    return <span className="text-[var(--color-muted)] text-sm">{display}</span>;
  }

  if (f.type === "bool") {
    return (
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-9 h-5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface2)] peer-checked:bg-[var(--color-accent)] transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:after:translate-x-4" />
      </label>
    );
  }
  if (f.type === "number") {
    return (
      <input
        type="number"
        inputMode="decimal"
        step="any"
        className="input-field text-sm"
        value={value === null || value === undefined ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          onChange(raw === "" ? null : raw);
        }}
      />
    );
  }
  if (f.type === "date") {
    const s = typeof value === "string" ? value.slice(0, 10) : "";
    return (
      <input
        type="date"
        className="input-field text-sm"
        value={s}
        onChange={(e) => onChange(e.target.value || null)}
      />
    );
  }
  if (f.type === "datetime") {
    const s =
      typeof value === "string"
        ? value.slice(0, 16)
        : value
          ? new Date(value as string).toISOString().slice(0, 16)
          : "";
    return (
      <input
        type="datetime-local"
        className="input-field text-sm"
        value={s}
        onChange={(e) => onChange(e.target.value ? new Date(e.target.value).toISOString() : null)}
      />
    );
  }
  if (f.type === "json" || f.type === "text") {
    return (
      <textarea
        className="input-field min-h-[120px] font-mono text-xs"
        value={
          typeof value === "string"
            ? value
            : value !== undefined && value !== null
              ? JSON.stringify(value, null, 2)
              : ""
        }
        onChange={(e) => {
          const txt = e.target.value;
          if (f.type === "json") {
            try {
              onChange(JSON.parse(txt));
            } catch {
              onChange(txt);
            }
          } else {
            onChange(txt);
          }
        }}
      />
    );
  }
  return (
    <input
      type="text"
      className="input-field text-sm"
      value={value === null || value === undefined ? "" : String(value)}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function groupFieldsBySections(fields: FieldSpec[]): { section: string | null; fields: FieldSpec[] }[] {
  const sectionMap = new Map<string | null, FieldSpec[]>();
  const sectionOrder: (string | null)[] = [];
  for (const f of fields) {
    const sec = f.section ?? null;
    if (!sectionMap.has(sec)) {
      sectionMap.set(sec, []);
      sectionOrder.push(sec);
    }
    sectionMap.get(sec)!.push(f);
  }
  return sectionOrder.map((sec) => ({ section: sec, fields: sectionMap.get(sec)! }));
}

export default function RecordPage() {
  const { resource, id } = useParams<{ resource: string; id?: string }>();
  const location = useLocation();
  const mode = location.pathname.endsWith("/new") ? "create" : "edit";
  const nav = useNavigate();
  const qc = useQueryClient();
  const { showToast, showError } = useToast();
  const { t } = useI18n();
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [err, setErr] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const metaQ = useQuery({ queryKey: ["meta"], queryFn: () => api.getMeta() });
  const meta = metaQ.data?.resources.find((r) => r.name === resource);

  const rowQ = useQuery({
    queryKey: ["record", resource, id],
    queryFn: () => api.getRecord(resource!, id!),
    enabled: mode === "edit" && !!resource && !!id,
  });

  useEffect(() => {
    if (mode === "edit" && rowQ.data && meta) {
      setForm(normalizeRecordForm(meta.fields, rowQ.data as Record<string, unknown>));
    }
  }, [mode, rowQ.data, meta]);

  useEffect(() => {
    if (mode !== "create" || !meta) return;
    const init: Record<string, unknown> = {};
    meta.fields.forEach((f) => {
      if (isFieldReadOnly(f, "create")) return;
      if (f.type === "bool") init[f.name] = false;
    });
    setForm(init);
  }, [mode, meta]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["list", resource] });
    void qc.invalidateQueries({ queryKey: ["record", resource, id] });
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!resource || !meta) throw new Error("no resource");
      const payload = buildWritablePayload(meta.fields, form, mode);
      if (mode === "create") return api.createRecord(resource, payload);
      return api.updateRecord(resource, id!, payload);
    },
    onSuccess: (data) => {
      invalidate();
      showToast(mode === "create" ? t("record.created") : t("record.updated"), "ok");
      if (mode === "create" && data?.id != null) {
        nav(`/r/${resource}/${encodeURIComponent(String(data.id))}`, { replace: true });
      } else if (mode === "create" && data?.token != null) {
        nav(`/r/${resource}/${encodeURIComponent(String(data.token))}`, { replace: true });
      } else if (mode === "create") {
        nav(`/r/${resource}`);
      }
    },
    onError: (e: Error) => setErr(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: () => api.deleteRecord(resource!, id!),
    onSuccess: () => {
      setConfirmDelete(false);
      showToast(t("record.deleted"), "ok");
      nav(`/r/${resource}`);
    },
    onError: (e: Error) => {
      setConfirmDelete(false);
      showError(e);
    },
  });

  const fields = useMemo(() => {
    const fs = meta?.fields ?? [];
    if (mode === "create") return fs.filter((f) => !isFieldReadOnly(f, "create"));
    return fs;
  }, [meta, mode]);

  const sections = useMemo(() => groupFieldsBySections(fields), [fields]);

  if (!resource || metaQ.isPending) {
    return (
      <div className="max-w-3xl space-y-4">
        <SkeletonBlock className="h-6 w-48" />
        <SkeletonBlock className="h-10 w-full" />
      </div>
    );
  }
  if (!meta) {
    return <p className="text-[var(--color-danger)]">{t("list.unknown", { resource })}</p>;
  }
  if (mode === "edit" && rowQ.isPending) {
    return (
      <div className="max-w-3xl space-y-4">
        <SkeletonBlock className="h-6 w-48" />
        <SkeletonBlock className="h-10 w-full" />
      </div>
    );
  }
  if (mode === "edit" && rowQ.isError) {
    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center">
        <p className="text-[var(--color-danger)] mb-3">{(rowQ.error as Error).message}</p>
        <button type="button" onClick={() => rowQ.refetch()} className="btn-primary">
          {t("common.retry")}
        </button>
      </div>
    );
  }

  const readOnlyResource = meta.read_only;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: t("nav.dashboard"), to: "/" },
            { label: meta.label, to: `/r/${resource}` },
            { label: mode === "create" ? t("record.create_title") : `#${id}` },
          ]}
        />
        <h1 className="text-2xl font-semibold font-display mt-2">
          {mode === "create" ? t("record.create_title") : t("record.edit_title", { id: id ?? "" })}
        </h1>
      </div>

      {mode === "edit" && <RelatedChips resource={resource} form={form} fields={meta.fields} />}

      {err && <p className="text-sm text-[var(--color-danger)]">{err}</p>}

      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          setErr("");
          save.mutate();
        }}
      >
        {sections.map(({ section, fields: secFields }) => (
          <div
            key={section ?? "_default"}
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-4"
          >
            {section && <h2 className="text-sm font-semibold text-[var(--color-muted)]">{section}</h2>}
            {secFields.map((f) => (
              <label key={f.name} className="block space-y-1.5">
                <span className="text-sm font-medium">{fieldDisplayName(f)}</span>
                {fieldInput(f, form[f.name], (v) => setForm((prev) => ({ ...prev, [f.name]: v })), mode)}
              </label>
            ))}
          </div>
        ))}

        <div className="flex flex-wrap gap-2">
          {!readOnlyResource && (
            <button type="submit" className="btn-primary" disabled={save.isPending}>
              {save.isPending ? t("common.saving") : t("record.save")}
            </button>
          )}
          <Link to={`/r/${resource}`} className="btn-ghost">
            {t("common.cancel")}
          </Link>
          {mode === "edit" && !readOnlyResource && (
            <button
              type="button"
              className="btn-danger ml-auto"
              onClick={() => setConfirmDelete(true)}
            >
              {t("record.delete")}
            </button>
          )}
        </div>
      </form>

      <ConfirmModal
        open={confirmDelete}
        title={t("confirm.delete_title")}
        description={t("confirm.delete_body")}
        tone="danger"
        confirmLabel={t("record.delete")}
        onConfirm={() => deleteMut.mutate()}
        onCancel={() => setConfirmDelete(false)}
        busy={deleteMut.isPending}
      />
    </div>
  );
}
