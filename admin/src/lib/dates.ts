export function formatDt(iso: string | null | undefined, fallback = "—"): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}.${month}.${year}, ${hours}:${minutes}`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString("ru-RU");
}

export function formatRub(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return `${formatNumber(Number(n))} ₽`;
}

export function formatPct(rate: number | null | undefined, digits = 1): string {
  if (rate == null || Number.isNaN(Number(rate))) return "—";
  const pct = Number(rate) <= 1 ? Number(rate) * 100 : Number(rate);
  return `${pct.toFixed(digits)}%`;
}

function ruPlural(n: number, one: string, few: string, many: string): string {
  const n100 = Math.abs(n) % 100;
  const n10 = n100 % 10;
  if (n100 >= 11 && n100 <= 14) return many;
  if (n10 === 1) return one;
  if (n10 >= 2 && n10 <= 4) return few;
  return many;
}

export function relativeTime(date: string): string {
  const now = Date.now();
  const then = new Date(date).getTime();
  const diffSec = Math.floor((now - then) / 1000);

  if (diffSec < 60) {
    const n = Math.max(0, diffSec);
    return `${n} ${ruPlural(n, "секунду", "секунды", "секунд")} назад`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} ${ruPlural(diffMin, "минуту", "минуты", "минут")} назад`;
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return `${diffHour} ${ruPlural(diffHour, "час", "часа", "часов")} назад`;
  }
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} ${ruPlural(diffDay, "день", "дня", "дней")} назад`;
}

export function getDefaultPeriod(days: number): { from: string; to: string } {
  const end = new Date();
  const start = subDays(end, days - 1);
  return { from: toISODate(start), to: toISODate(end) };
}

export function subDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result;
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function inclusiveDaySpan(from: string, to: string): number {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  if (isNaN(a) || isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

export function formatAgeSec(sec: number | null | undefined): string {
  if (sec == null || Number.isNaN(sec)) return "—";
  if (sec < 60) return `${sec}с`;
  if (sec < 3600) return `${Math.floor(sec / 60)}м`;
  return `${Math.floor(sec / 3600)}ч ${Math.floor((sec % 3600) / 60)}м`;
}
