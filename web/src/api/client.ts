import { apiUrl, authedFetch } from "../auth";
import {
  inferErrorCodeFromResponse,
  normalizeErrorCode,
  resolveErrorCode,
  type ErrorCode,
} from "../utils/errors";

export class ApiError extends Error {
  status: number;
  code: ErrorCode;

  constructor(code: ErrorCode, status: number) {
    super(code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

export { resolveErrorCode, type ErrorCode };

type ErrorBody = { code?: string; error?: string; message?: string };

export async function parseApiError(res: Response): Promise<ApiError> {
  let body: ErrorBody = {};
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* ignore */
  }

  if (body.code) {
    return new ApiError(normalizeErrorCode(body.code), res.status);
  }

  const hint = body.error ?? body.message;
  return new ApiError(inferErrorCodeFromResponse(res.status, hint), res.status);
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(apiUrl(path), init);
  if (!res.ok) throw await parseApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
