import type { Reminder, ReminderPayload, ReminderStatus, ReminderSuggestion } from "../types";
import { apiJson } from "./client";

function unwrapList<T>(data: T[] | { reminders?: T[]; items?: T[] } | null | undefined): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.reminders ?? data.items ?? [];
}

export async function fetchReminders(status: ReminderStatus | "all" = "active"): Promise<Reminder[]> {
  const data = await apiJson<Reminder[] | { reminders?: Reminder[]; items?: Reminder[] }>(
    `/reminders?status=${status}`,
  );
  return unwrapList(data);
}

export async function fetchReminder(id: number): Promise<Reminder> {
  return apiJson<Reminder>(`/reminders/${id}`);
}

export async function createReminder(payload: ReminderPayload): Promise<Reminder> {
  return apiJson<Reminder>("/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function updateReminder(id: number, payload: ReminderPayload): Promise<Reminder> {
  return apiJson<Reminder>(`/reminders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function deleteReminder(id: number): Promise<void> {
  await apiJson<void>(`/reminders/${id}`, { method: "DELETE" });
}

export async function completeReminder(id: number): Promise<Reminder | undefined> {
  return apiJson<Reminder | undefined>(`/reminders/${id}/complete`, { method: "POST" });
}

export async function fetchReminderSuggestions(): Promise<ReminderSuggestion[]> {
  const data = await apiJson<
    ReminderSuggestion[] | { suggestions?: ReminderSuggestion[]; items?: ReminderSuggestion[] }
  >("/reminders/suggestions");
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.suggestions ?? data.items ?? [];
}
