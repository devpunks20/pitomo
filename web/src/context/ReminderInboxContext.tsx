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
import { useToast } from "./ToastContext";

type ReminderInboxValue = {
  unread: ReminderNotification[];
  refreshUnread: (opts?: { resurface?: boolean }) => Promise<void>;
  markRead: (id: number) => Promise<void>;
};

const ReminderInboxContext = createContext<ReminderInboxValue | null>(null);

function noticeKey(id: number): string {
  return `reminder-n-${id}`;
}

export function ReminderInboxProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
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

      for (const n of rows) {
        if (!resurface && dismissedRef.current.has(n.id)) continue;
        if (shownRef.current.has(n.id)) continue;
        shownRef.current.add(n.id);
        const body = (n.body || "").trim();
        showNotice({
          key: noticeKey(n.id),
          title: n.title,
          message: body,
          persistent: true,
          onClick: () => navigate("/app/reminders"),
          onDismiss: () => {
            shownRef.current.delete(n.id);
            dismissedRef.current.add(n.id);
          },
        });
      }
    },
    [dismissToastByKey, navigate, showNotice],
  );

  const refreshUnread = useCallback(
    async (opts?: { resurface?: boolean }) => {
      try {
        const rows = await fetchReminderNotifications("unread");
        setUnread(rows);
        presentToasts(rows, Boolean(opts?.resurface));
      } catch {
        setUnread([]);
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
    void refreshUnread({ resurface: true });
    const tick = () => {
      void refreshUnread();
    };
    const id = window.setInterval(tick, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void refreshUnread({ resurface: true });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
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
