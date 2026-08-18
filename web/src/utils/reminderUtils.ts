import { tCount, type TranslationKey } from "../i18n/translations";
import type {
  Locale,
  Reminder,
  ReminderIntervalUnit,
  ReminderLeadUnit,
  ReminderSuggestion,
  ReminderType,
} from "../types";

export const REMINDER_TYPES: ReminderType[] = [
  "vaccination",
  "deworming",
  "ectoparasite",
  "vet",
  "food",
  "grooming",
  "medication",
  "custom",
];

export const INTERVAL_UNITS: ReminderIntervalUnit[] = ["minute", "hour", "day", "month"];
export const LEAD_UNITS: ReminderLeadUnit[] = ["minute", "hour", "day"];

const localeMap: Record<Locale, string> = {
  ru: "ru-RU",
  en: "en-US",
  kk: "kk-KZ",
  zh: "zh-CN",
};

export function reminderTypeKey(type: ReminderType): TranslationKey {
  return `reminder_type_${type}` as TranslationKey;
}

export function reminderUnitKey(unit: ReminderIntervalUnit | ReminderLeadUnit): TranslationKey {
  return `reminder_unit_${unit}` as TranslationKey;
}

export function formatReminderEvery(
  locale: Locale,
  value: number,
  unit: ReminderIntervalUnit,
): string {
  return tCount(locale, `reminder_every_${unit}`, value);
}

export function formatReminderLead(locale: Locale, value: number, unit: ReminderLeadUnit): string {
  return tCount(locale, `reminder_lead_${unit}`, value);
}

export function isReminderType(value: string): value is ReminderType {
  return (REMINDER_TYPES as string[]).includes(value);
}

export function moscowDateTimeParts(date = new Date()): { date: string; time: string } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${hour}:${parts.minute}`,
  };
}

export function splitMskDateTime(iso?: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return { date: m[1], time: m[2] };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };
  return moscowDateTimeParts(d);
}

export function toMskIso(date: string, time: string): string {
  const hhmm = time.length === 5 ? `${time}:00` : time;
  return `${date}T${hhmm}+03:00`;
}

export function formatReminderDateTime(iso: string, locale: Locale): string {
  const parts = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  let dt: Date | null = null;
  if (parts) {
    dt = new Date(
      Number(parts[1]),
      Number(parts[2]) - 1,
      Number(parts[3]),
      Number(parts[4]),
      Number(parts[5]),
    );
  } else {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      const msk = moscowDateTimeParts(parsed);
      dt = new Date(
        Number(msk.date.slice(0, 4)),
        Number(msk.date.slice(5, 7)) - 1,
        Number(msk.date.slice(8, 10)),
        Number(msk.time.slice(0, 2)),
        Number(msk.time.slice(3, 5)),
      );
    }
  }
  if (!dt || Number.isNaN(dt.getTime())) return "—";
  return new Intl.DateTimeFormat(localeMap[locale], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt);
}

export function reminderDisplayIso(reminder: Reminder): string {
  return reminder.remind_at_msk || reminder.remind_at;
}

export function petNamesLabel(
  item: { all_pets?: boolean; pet_name?: string; pet_names?: string[] },
  allPets: string,
): string {
  const names = (item.pet_names ?? []).map((n) => n.trim()).filter(Boolean);
  if (names.length > 0) return names.join(", ");
  const single = item.pet_name?.trim();
  if (single) return single;
  return allPets;
}

export function isReminderOverdue(reminder: Reminder): boolean {
  if (reminder.status !== "active") return false;
  const iso = reminder.remind_at || reminder.remind_at_msk;
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) && ts < Date.now();
}

export function suggestionKey(s: ReminderSuggestion): string {
  return [s.type, s.pet_id ?? "all", s.source, s.source_date ?? "", s.title].join("|");
}

const DISMISSED_KEY = "pitomo-reminder-dismissed-suggestions";

export function readDismissedSuggestions(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function writeDismissedSuggestions(keys: string[]): void {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify(keys));
  } catch {
    /* ignore quota / private mode */
  }
}
