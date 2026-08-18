import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "react-router-dom";
import { fetchReminderNotifications, markReminderNotificationRead } from "../api/remindersApi";
import type { ReminderNotification } from "../types";
import { formatReminderDateTime, petNamesLabel } from "../utils/reminderUtils";
import { useLocale } from "./LocaleContext";
import { useToast } from "./ToastContext";

type ReminderInboxValue = {
  unread: ReminderNotification[];
  refreshUnread: (opts?: { resurface?: boolean }) => Promise<void>;
  markRead: (id: number) => Promise<void>;
};

const ReminderInboxContext = createContext<ReminderInboxValue | null>(null);

const POLL_MS = 25_000;

function noticeKey(id: number): string {
  return `reminder-n-${id}`;
}

export function ReminderInboxProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { locale, tr } = useLocale();
  const { showNotice, dismissToastByKey } = useToast();
  const [unread, setUnread] = useState<ReminderNotification[]>([]);
  const dismissedRef = useRef<Set<number>>(new Set());
  const shownRef = useRef<Set<number>>(new Set());

  const presentToasts = useCallback(
    (rows: ReminderNotification[], resurface: boolean) => {
      if (resurface) dismissedRef.current.clear();

      const unreadIds = new Set(rows.map((n) => n.id));
      for (const id of [...shownRef.current]) {
        if (!unreadIds.has(id)) {
          shownRef.current.delete(id);
          dismissedRef.current.delete(id);
          dismissToastByKey(noticeKey(id));
        }
      }

      const allPets = tr("reminder_all_pets");
      const tz = tr("reminder_msk");
      for (const n of rows) {
        if (!resurface && dismissedRef.current.has(n.id)) continue;
        if (shownRef.current.has(n.id)) continue;
        shownRef.current.add(n.id);
        showNotice({
          key: noticeKey(n.id),
          title: n.title,
          petLabel: petNamesLabel(n, allPets),
          when: formatReminderDateTime(n.fired_at, locale),
          tz,
          persistent: true,
          onClick: () => navigate("/app/reminders"),
          onDismiss: () => {
            shownRef.current.delete(n.id);
            dismissedRef.current.add(n.id);
          },
        });
      }
    },
    [dismissToastByKey, locale, navigate, showNotice, tr],
  );

  const refreshUnread = useCallback(
    async (opts?: { resurface?: boolean }) => {
      try {
        const rows = await fetchReminderNotifications("unread");
        setUnread(rows);
        presentToasts(rows, Boolean(opts?.resurface));
      } catch {
        /* keep last unread so a blip does not hide the inbox */
      }
    },
    [presentToasts],
  );

  const markRead = useCallback(
    async (id: number) => {
      await markReminderNotificationRead(id);
      dismissedRef.current.add(id);
      shownRef.current.delete(id);
      dismissToastByKey(noticeKey(id));
      setUnread((prev) => prev.filter((n) => n.id !== id));
    },
    [dismissToastByKey],
  );

  useEffect(() => {
    void refreshUnread();
    const tick = () => {
      void refreshUnread();
    };
    const id = window.setInterval(tick, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    const onFocus = () => tick();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshUnread]);

  const value = useMemo(
    () => ({ unread, refreshUnread, markRead }),
    [unread, refreshUnread, markRead],
  );

  return <ReminderInboxContext.Provider value={value}>{children}</ReminderInboxContext.Provider>;
}

export function useReminderInbox(): ReminderInboxValue {
  const ctx = useContext(ReminderInboxContext);
  if (!ctx) throw new Error("useReminderInbox must be used within ReminderInboxProvider");
  return ctx;
}
