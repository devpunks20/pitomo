import { apiUrl, authedFetch, clearTokens, getAccessToken } from "./auth";
import { ensureTimeseriesPoints } from "./lib/ensureArray";
import type {
  AdminUser,
  ListResponse,
  MetaResponse,
  OCRSettings,
  ScansBreakdown,
  StatsOverview,
  StatsTimeseries,
} from "./types";
import { ApiError } from "./types";

export type { MetaResponse, ListResponse, StatsOverview, StatsTimeseries };
export { ApiError };

const ADMIN_API_BASE = import.meta.env.VITE_API_BASE || "";

async function parseError(res: Response): Promise<ApiError> {
  let detail = res.statusText;
  let code: string | undefined;
  try {
    const body = (await res.json()) as {
      detail?: string;
      code?: string;
      error?: string | { message?: string; code?: string };
    };
    detail =
      body.detail ||
      (typeof body.error === "string" ? body.error : body.error?.message) ||
      detail;
    code = body.code || (typeof body.error === "object" ? body.error?.code : undefined);
  } catch {
    /* ignore */
  }
  return new ApiError(detail, res.status, code);
}

async function adminFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = ADMIN_API_BASE + path;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  const tok = getAccessToken();
  if (tok) headers.Authorization = `Bearer ${tok}`;

  let res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    res = await authedFetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  }
  if (!res.ok) throw await parseError(res);
  return res;
}

async function adminJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await adminFetch(path, init);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function qs(params: Record<string, string> = {}): string {
  const s = new URLSearchParams(params).toString();
  return s ? `?${s}` : "";
}

function withTz(params: Record<string, string> = {}): Record<string, string> {
  const out = { ...params };
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && !out.tz) out.tz = tz;
  } catch {
    /* ignore */
  }
  return out;
}

export type TgStart = { token: string; deeplink: string };

export type TgStatus =
  | { status: "pending" | "expired" }
  | {
      status: "confirmed";
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: AdminUser;
    }
  | { status: string };

export function useAuthLabConfirm(): boolean {
  const flag = import.meta.env.VITE_AUTH_LAB_CONFIRM;
  return flag === "1" || flag === "true";
}

export async function startTgLogin(): Promise<TgStart> {
  const res = await fetch(apiUrl("/auth/tg/start"), { method: "POST" });
  if (!res.ok) throw await parseError(res);
  return res.json();
}

export async function pollTgStatus(token: string): Promise<TgStatus> {
  const res = await fetch(apiUrl(`/auth/tg/status?token=${encodeURIComponent(token)}`));
  if (!res.ok) throw await parseError(res);
  const body = (await res.json()) as {
    status?: string;
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: AdminUser;
  };
  if (body.status === "confirmed") {
    if (!body.access_token || !body.refresh_token || !body.user) {
      return { status: "pending" };
    }
    return {
      status: "confirmed",
      access_token: body.access_token,
      refresh_token: body.refresh_token,
      expires_in: body.expires_in ?? 0,
      user: body.user,
    };
  }
  if (body.status === "expired") return { status: "expired" };
  return { status: "pending" };
}

export async function labConfirmLogin(token: string): Promise<void> {
  const res = await fetch(apiUrl("/auth/tg/lab-confirm"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) throw await parseError(res);
}

export async function getMe(): Promise<AdminUser> {
  return adminJSON<AdminUser>("/admin/api/auth/me");
}

export async function logout(): Promise<void> {
  clearTokens();
}

export async function getMeta(): Promise<MetaResponse> {
  return adminJSON<MetaResponse>("/admin/api/meta");
}

export function buildListURL(resource: string, params: Record<string, string>): string {
  return `/admin/api/${resource}${qs(params)}`;
}

export async function listRecords(
  resource: string,
  params: Record<string, string>,
): Promise<ListResponse> {
  return adminJSON<ListResponse>(buildListURL(resource, params));
}

export async function exportRecords(
  resource: string,
  params: Record<string, string>,
  format: "csv" | "xlsx",
): Promise<{ filename: string; blob: Blob }> {
  const p: Record<string, string> = { ...params, format };
  delete p.page;
  delete p.page_size;
  const res = await adminFetch(`/admin/api/${encodeURIComponent(resource)}/export${qs(p)}`);
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/i.exec(cd) || /filename=([^;\s]+)/i.exec(cd);
  const filename = match?.[1]?.replace(/['"]/g, "") || `${resource}-export.${format}`;
  return { filename, blob };
}

export async function getRecord(resource: string, id: string | number) {
  return adminJSON<Record<string, unknown>>(
    `/admin/api/${resource}/${encodeURIComponent(String(id))}`,
  );
}

export async function createRecord(resource: string, data: Record<string, unknown>) {
  return adminJSON<Record<string, unknown>>(`/admin/api/${resource}`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateRecord(
  resource: string,
  id: string | number,
  data: Record<string, unknown>,
) {
  return adminJSON<Record<string, unknown>>(
    `/admin/api/${resource}/${encodeURIComponent(String(id))}`,
    {
      method: "PATCH",
      body: JSON.stringify(data),
    },
  );
}

export async function deleteRecord(resource: string, id: string | number) {
  await adminFetch(`/admin/api/${resource}/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
}

export async function bulkDelete(resource: string, ids: Array<string | number>) {
  return adminJSON<{ deleted: number }>(`/admin/api/${resource}/bulk-delete`, {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

export async function getStatsOverview(
  params: Record<string, string> = {},
): Promise<StatsOverview> {
  return adminJSON<StatsOverview>(`/admin/api/stats/overview${qs(withTz(params))}`);
}

export async function getStatsTimeseries(
  params: Record<string, string> = {},
): Promise<StatsTimeseries> {
  const raw = await adminJSON<StatsTimeseries>(`/admin/api/stats/timeseries${qs(withTz(params))}`);
  return {
    points: ensureTimeseriesPoints(raw.points).map((p) => ({
      date: String(p.date ?? p.day ?? ""),
      ...p,
    })),
  };
}

export async function getScansBreakdown(
  params: Record<string, string> = {},
): Promise<ScansBreakdown> {
  return adminJSON<ScansBreakdown>(`/admin/api/stats/scans/breakdown${qs(withTz(params))}`);
}

export async function getOCRSettings(): Promise<OCRSettings> {
  return adminJSON<OCRSettings>("/admin/api/settings/ocr");
}

export async function putOCRSettings(data: OCRSettings): Promise<OCRSettings> {
  return adminJSON<OCRSettings>("/admin/api/settings/ocr", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export type OllamaTagsResponse = {
  models?: Array<{ name: string; size?: number; digest?: string; modified_at?: string }>;
};

export async function getOllamaTags(): Promise<OllamaTagsResponse> {
  return adminJSON<OllamaTagsResponse>("/admin/api/settings/ocr/ollama/tags");
}

export type OllamaPullEvent = {
  phase: "start" | "progress" | "done" | "error";
  model?: string;
  status?: string;
  digest?: string;
  total?: number;
  completed?: number;
  percent?: number;
  message?: string;
};

export async function pullOllamaModel(
  model: string,
  onEvent: (ev: OllamaPullEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await adminFetch("/admin/api/settings/ocr/ollama/pull", {
    method: "POST",
    body: JSON.stringify({ model }),
    signal,
  });
  if (!res.body) {
    throw new Error("streaming unsupported");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let ev: OllamaPullEvent;
      try {
        ev = JSON.parse(trimmed) as OllamaPullEvent;
      } catch {
        continue;
      }
      onEvent(ev);
      if (ev.phase === "error") {
        throw new Error(ev.message || "ollama pull failed");
      }
    }
  }
  if (buffer.trim()) {
    try {
      const ev = JSON.parse(buffer.trim()) as OllamaPullEvent;
      onEvent(ev);
      if (ev.phase === "error") {
        throw new Error(ev.message || "ollama pull failed");
      }
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
    }
  }
}

