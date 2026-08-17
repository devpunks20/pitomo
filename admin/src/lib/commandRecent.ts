const STORAGE_KEY = "pitomo-admin-cmd-recent";
const MAX_RECENT = 8;

export type RecentDestination = {
  to: string;
  label: string;
  hint?: string;
};

export function loadRecentDestinations(): RecentDestination[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is RecentDestination =>
          !!item &&
          typeof item === "object" &&
          typeof (item as RecentDestination).to === "string" &&
          typeof (item as RecentDestination).label === "string",
      )
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function pushRecentDestination(dest: RecentDestination): RecentDestination[] {
  const next = [
    dest,
    ...loadRecentDestinations().filter((r) => r.to !== dest.to),
  ].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota / private mode */
  }
  return next;
}
