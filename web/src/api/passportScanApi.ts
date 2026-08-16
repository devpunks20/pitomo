import { apiUrl, authedFetch } from "../auth";
import { parseApiError } from "./client";

export type PassportScanOCR = {
  pet_hints?: Record<string, string>;
  vaccinations?: Record<string, string>[];
  treatments?: Record<string, string>[];
};

export type PassportScan = {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  error_message?: string;
  ocr_result?: PassportScanOCR;
};

export async function uploadPassportScan(file: File): Promise<PassportScan> {
  const form = new FormData();
  form.append("passport", file);
  const res = await authedFetch(apiUrl("/passport-scans"), { method: "POST", body: form });
  if (!res.ok) throw await parseApiError(res);
  return (await res.json()) as PassportScan;
}

export async function fetchPassportScan(id: string): Promise<PassportScan> {
  const res = await authedFetch(apiUrl(`/passport-scans/${id}`));
  if (!res.ok) throw await parseApiError(res);
  return (await res.json()) as PassportScan;
}

export async function waitForPassportScan(
  id: string,
  opts?: { intervalMs?: number; timeoutMs?: number },
): Promise<PassportScan> {
  const intervalMs = opts?.intervalMs ?? 2000;
  const timeoutMs = opts?.timeoutMs ?? 120_000;
  const started = Date.now();

  for (;;) {
    const scan = await fetchPassportScan(id);
    if (scan.status === "completed" || scan.status === "failed") {
      return scan;
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error("scan_timeout");
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}
