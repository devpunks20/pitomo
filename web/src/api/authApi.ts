import { apiUrl } from "../auth";
import type { User } from "../types";
import { apiJson, parseApiError } from "./client";

export type TgStart = { token: string; deeplink: string };

export type TgStatus =
  | { status: "pending" | "expired" }
  | {
      status: "confirmed";
      access_token: string;
      refresh_token: string;
      expires_in: number;
      user: User;
    };

export function useAuthLabConfirm(): boolean {
  const flag = import.meta.env.VITE_AUTH_LAB_CONFIRM;
  return flag === "1" || flag === "true";
}

export async function startTgLogin(): Promise<TgStart> {
  const res = await fetch(apiUrl("/auth/tg/start"), { method: "POST" });
  if (!res.ok) throw await parseApiError(res);
  return res.json();
}

export async function pollTgStatus(token: string): Promise<TgStatus> {
  const res = await fetch(apiUrl(`/auth/tg/status?token=${encodeURIComponent(token)}`));
  if (!res.ok) throw await parseApiError(res);
  const body = (await res.json()) as {
    status?: string;
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: User;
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
  if (!res.ok) throw await parseApiError(res);
}

export async function fetchMe(): Promise<User> {
  return apiJson<User>("/me");
}
