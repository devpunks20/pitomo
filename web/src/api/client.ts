import { apiUrl, authedFetch } from "../auth";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function parseApiError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error?: string };
    if (body?.error) return new ApiError(body.error, res.status);
  } catch {
    /* ignore */
  }
  return new ApiError(res.statusText || "Ошибка запроса", res.status);
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(apiUrl(path), init);
  if (!res.ok) throw await parseApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
