import { apiUrl, authedFetch } from "../auth";
import { mergeOcrResults } from "../utils/scanUtils";
import { ApiError, parseApiError } from "./client";

export type PassportScanOCR = {
  pet_hints?: Record<string, string>;
  vaccinations?: Record<string, string>[];
  treatments?: Record<string, string>[];
  raw_notes?: string;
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
      throw new ApiError("SCAN_TIMEOUT", 408);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

export async function scanPassportFiles(
  files: File[],
  onProgress?: (current: number, total: number) => void,
): Promise<{ ocr: PassportScanOCR; photoFile?: File }> {
  if (files.length === 0) {
    throw new ApiError("PASSPORT_FIELD_REQUIRED", 400);
  }

  const ocrResults: PassportScanOCR[] = [];
  let photoFile: File | undefined;

  for (let i = 0; i < files.length; i++) {
    onProgress?.(i + 1, files.length);
    const created = await uploadPassportScan(files[i]);
    const scan = await waitForPassportScan(created.id);
    if (scan.status === "failed") {
      throw new ApiError("SCAN_FAILED", 500);
    }
    ocrResults.push(scan.ocr_result ?? {});
    if (!photoFile && files[i].type.startsWith("image/")) {
      photoFile = files[i];
    }
  }

  return { ocr: mergeOcrResults(ocrResults), photoFile };
}
