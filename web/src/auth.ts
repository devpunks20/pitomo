import type { User } from "./types";

const API_URL = import.meta.env.VITE_API_URL || "/api";

const ACCESS_KEY = "pitomo_access_token";
const REFRESH_KEY = "pitomo_refresh_token";
const USER_KEY = "pitomo-user";

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(key);
}

function writeStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(key, value);
}

function removeStorage(key: string): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(key);
}

export function getAccessToken(): string | null {
  return readStorage(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return readStorage(REFRESH_KEY);
}

export function setTokens(access: string, refresh?: string | null): void {
  writeStorage(ACCESS_KEY, access);
  if (refresh) writeStorage(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  removeStorage(ACCESS_KEY);
  removeStorage(REFRESH_KEY);
  removeStorage(USER_KEY);
}

export function getStoredUser(): User | null {
  const raw = readStorage(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setStoredUser(user: User): void {
  writeStorage(USER_KEY, JSON.stringify(user));
}

export function displayName(user: User | null): string {
  if (!user) return "Пользователь";
  const full = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  if (full) return full;
  if (user.username) return `@${user.username}`;
  return "Пользователь";
}

let refreshInFlight: Promise<string | null> | null = null;

export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const refresh = getRefreshToken();
  if (!refresh) return Promise.resolve(null);

  refreshInFlight = (async () => {
    try {
      const res = await fetch(apiUrl("/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) {
        clearTokens();
        return null;
      }
      const data: { access_token: string; refresh_token: string } = await res.json();
      setTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function mergeAuthHeaders(init: RequestInit, tok: string | null): Headers {
  const headers = new Headers(init.headers);
  if (init.body instanceof FormData) {
    headers.delete("Content-Type");
  }
  if (tok) headers.set("Authorization", `Bearer ${tok}`);
  else headers.delete("Authorization");
  return headers;
}

export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const withAuth = (tok: string | null): RequestInit => ({
    ...init,
    headers: mergeAuthHeaders(init, tok),
  });

  let res = await fetch(input, withAuth(getAccessToken()));
  if (res.status !== 401) return res;

  const refreshed = await refreshAccessToken();
  if (!refreshed) return res;

  return fetch(input, withAuth(refreshed));
}

export function apiUrl(path: string): string {
  const base = API_URL.replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

export function isAuthenticated(): boolean {
  return Boolean(getAccessToken());
}

export function logout(): void {
  clearTokens();
}
