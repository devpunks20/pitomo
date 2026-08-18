import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError } from "../../api/client";
import {
  deleteReminder,
  deleteReminderNotification,
  fetchReminderNotifications,
  fetchReminderSuggestions,
  fetchReminders,
} from "../../api/remindersApi";
import { fetchPets } from "../../api/petsApi";
import { ConfirmDialog } from "../../components/dashboard/ConfirmDialog";
import { ReminderFormDialog } from "../../components/dashboard/ReminderFormDialog";
import { PencilIcon } from "../../components/ui/PencilIcon";
import { useLocale } from "../../context/LocaleContext";
import { useReminderInbox } from "../../context/ReminderInboxContext";
import { useToast } from "../../context/ToastContext";
import type { Locale, Pet, Reminder, ReminderNotification, ReminderSuggestion, ReminderStatus } from "../../types";
import {
  formatReminderDateTime,
  isReminderOverdue,
  petNamesLabel,
  readDismissedSuggestions,
  reminderDisplayIso,
  reminderTypeKey,
  reminderUnitKey,
  suggestionKey,
  writeDismissedSuggestions,
} from "../../utils/reminderUtils";

type PendingDelete =
  | { kind: "reminder"; id: number; title: string }
  | { kind: "notification"; id: number; title: string };

export function RemindersPage() {
  const { tr, locale } = useLocale();
  const { showErrorFrom } = useToast();
  const { unread, markRead, refreshUnread } = useReminderInbox();

  const [pets, setPets] = useState<Pet[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [readNotifs, setReadNotifs] = useState<ReminderNotification[]>([]);
  const [suggestions, setSuggestions] = useState<ReminderSuggestion[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissedSuggestions());
  const [tab, setTab] = useState<ReminderStatus>("active");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [prefill, setPrefill] = useState<{ reminder?: Reminder; suggestion?: ReminderSuggestion } | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<PendingDelete | null>(null);

  const loadUpcoming = useCallback(
    async (silent = false) => {
      try {
        const rows = await fetchReminders("active");
        setReminders(rows);
      } catch (e) {
        if (!silent) {
          setReminders([]);
          showErrorFrom(e);
        }
      }
    },
    [showErrorFrom],
  );

  const loadRead = useCallback(
    async (silent = false) => {
      try {
        const rows = await fetchReminderNotifications("read");
        setReadNotifs(rows);
      } catch (e) {
        setReadNotifs([]);
        if (silent) return;
        if (
          e instanceof ApiError &&
          (e.status === 404 || e.code === "NOT_FOUND" || e.code === "ENDPOINT_NOT_FOUND")
        ) {
          return;
        }
        showErrorFrom(e);
      }
    },
    [showErrorFrom],
  );

  useEffect(() => {
    fetchPets()
      .then(setPets)
      .catch(() => setPets([]));
    fetchReminderSuggestions()
      .then(setSuggestions)
      .catch(() => setSuggestions([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const load = tab === "completed" ? loadRead() : loadUpcoming();
    Promise.resolve(load)
      .catch(() => {
        if (!cancelled && tab === "active") setReminders([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, loadRead, loadUpcoming]);

  useEffect(() => {
    const tick = () => {
      if (tab === "completed") {
        void loadRead(true);
      } else {
        void loadUpcoming(true);
        void refreshUnread();
      }
    };
    const id = window.setInterval(tick, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadRead, loadUpcoming, refreshUnread, tab]);

  const visibleSuggestions = useMemo(
    () => suggestions.filter((s) => !dismissed.includes(suggestionKey(s))),
    [suggestions, dismissed],
  );

  const dismissSuggestion = (s: ReminderSuggestion) => {
    const next = [...dismissed, suggestionKey(s)];
    setDismissed(next);
    writeDismissedSuggestions(next);
  };

  const openCreate = (suggestion?: ReminderSuggestion) => {
    if (suggestion) dismissSuggestion(suggestion);
    setPrefill(suggestion ? { suggestion } : null);
    setFormOpen(true);
  };

  const openEdit = (reminder: Reminder) => {
    setPrefill({ reminder });
    setFormOpen(true);
  };

  const onSaved = async () => {
    setFormOpen(false);
    setPrefill(null);
    await loadUpcoming(true);
  };

  const onRead = async (notification: ReminderNotification) => {
    try {
      await markRead(notification.id);
    } catch (e) {
      showErrorFrom(e);
    }
  };

  const onConfirmDelete = async () => {
    if (!toDelete) return;
    try {
      if (toDelete.kind === "reminder") {
        await deleteReminder(toDelete.id);
        setToDelete(null);
        await loadUpcoming(true);
      } else {
        await deleteReminderNotification(toDelete.id);
        setToDelete(null);
        await loadRead(true);
      }
    } catch (e) {
      showErrorFrom(e);
    }
  };

  const allPetsLabel = tr("reminder_all_pets");

  const upcoming = useMemo(() => {
    const unreadReminderIds = new Set(
      unread.map((n) => n.reminder_id).filter((id): id is number => id != null),
    );
    return [...reminders]
      .filter((r) => !unreadReminderIds.has(r.id))
      .sort((a, b) => reminderDisplayIso(a).localeCompare(reminderDisplayIso(b)));
  }, [reminders, unread]);

  const sortedUnread = useMemo(
    () => [...unread].sort((a, b) => (b.fired_at || "").localeCompare(a.fired_at || "")),
    [unread],
  );

  const sortedRead = useMemo(
    () => [...readNotifs].sort((a, b) => (b.fired_at || b.read_at || "").localeCompare(a.fired_at || a.read_at || "")),
    [readNotifs],
  );

  const activeEmpty = sortedUnread.length === 0 && upcoming.length === 0;
  const completedEmpty = sortedRead.length === 0;

  return (
    <div className="reminders-page">
      <header className="page-header page-header--row">
        <h1>{tr("nav_reminders")}</h1>
        <button type="button" className="btn btn-primary" onClick={() => openCreate()}>
          {tr("reminder_create")}
        </button>
      </header>

      {visibleSuggestions.length > 0 && tab === "active" ? (
        <section className="reminder-suggestions-wrap" aria-label={tr("reminder_suggestions")}>
          <h2 className="reminder-section-title">{tr("reminder_suggestions")}</h2>
          <div className="reminder-suggestions">
            {visibleSuggestions.map((s) => (
              <article key={suggestionKey(s)} className="card reminder-suggestion">
                <button
                  type="button"
                  className="reminder-suggestion__body"
                  onClick={() => openCreate(s)}
                >
                  <strong>{s.title}</strong>
                  <span className="muted">
                    {s.pet_name || tr("reminder_all_pets")}
                    {s.source_date ? ` · ${s.source_date}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  className="reminder-suggestion__dismiss"
                  aria-label={tr("reminder_suggestion_dismiss")}
                  onClick={() => dismissSuggestion(s)}
                >
                  ×
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <div className="reminder-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "active"}
          className={`reminder-tabs__btn ${tab === "active" ? "reminder-tabs__btn--active" : ""}`}
          onClick={() => setTab("active")}
        >
          {tr("reminder_tab_active")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "completed"}
          className={`reminder-tabs__btn ${tab === "completed" ? "reminder-tabs__btn--active" : ""}`}
          onClick={() => setTab("completed")}
        >
          {tr("reminder_tab_completed")}
        </button>
      </div>

      {loading && ((tab === "completed" && completedEmpty) || (tab === "active" && activeEmpty)) ? (
        <p className="muted">{tr("loading")}</p>
      ) : tab === "active" && activeEmpty ? (
        <motion.div
          className="empty-pets empty-pets--compact"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="reminder-empty-emoji" aria-hidden="true">
            🔔
          </span>
          <h2>{tr("reminder_empty_title")}</h2>
          <p className="muted reminder-empty__text">{tr("reminder_empty_text")}</p>
          <button type="button" className="btn btn-primary" onClick={() => openCreate()}>
            {tr("reminder_empty_cta")}
          </button>
        </motion.div>
      ) : tab === "completed" && completedEmpty ? (
        <p className="muted">{tr("reminder_empty_completed")}</p>
      ) : tab === "active" ? (
        <div className="reminder-list">
          {sortedUnread.map((notification, i) => (
            <NotificationCard
              key={`n-${notification.id}`}
              notification={notification}
              locale={locale}
              petLabel={petNamesLabel(notification, allPetsLabel)}
              msk={tr("reminder_msk")}
              index={i}
              unread
              readLabel={tr("reminder_read")}
              onRead={() => {
                void onRead(notification);
              }}
            />
          ))}
          {upcoming.map((reminder, i) => {
            const overdue = isReminderOverdue(reminder);
            return (
              <motion.article
                key={`r-${reminder.id}`}
                className={`card reminder-card reminder-card--dismissable ${overdue ? "reminder-card--overdue" : ""}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(sortedUnread.length + i, 8) * 0.03 }}
              >
                <button
                  type="button"
                  className="reminder-card__close"
                  aria-label={tr("delete")}
                  onClick={() => setToDelete({ kind: "reminder", id: reminder.id, title: reminder.title })}
                >
                  ×
                </button>
                <div className="reminder-card__main">
                  <h3>{reminder.title}</h3>
                  <p className="reminder-card__pet">{petNamesLabel(reminder, allPetsLabel)}</p>
                  <p className="reminder-card__when">
                    <span className="reminder-when">
                      {formatReminderDateTime(reminderDisplayIso(reminder), locale)}
                      <span className="reminder-tz">{tr("reminder_msk")}</span>
                    </span>
                  </p>
                  <div className="reminder-card__badges">
                    <span className="reminder-badge">{tr(reminderTypeKey(reminder.type))}</span>
                    {overdue ? (
                      <span className="reminder-badge reminder-badge--overdue">
                        {tr("reminder_overdue")}
                      </span>
                    ) : null}
                    {reminder.once ? (
                      <span className="reminder-badge reminder-badge--soft">{tr("reminder_badge_once")}</span>
                    ) : reminder.interval_value && reminder.interval_unit ? (
                      <span className="reminder-badge reminder-badge--soft">
                        {tr("reminder_every", {
                          value: reminder.interval_value,
                          unit: tr(reminderUnitKey(reminder.interval_unit)),
                        })}
                      </span>
                    ) : null}
                    {reminder.notify_before_value && reminder.notify_before_unit ? (
                      <span className="reminder-badge reminder-badge--soft">
                        {tr("reminder_lead_badge", {
                          value: reminder.notify_before_value,
                          unit: tr(reminderUnitKey(reminder.notify_before_unit)),
                        })}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="reminder-card__actions reminder-card__actions--compact">
                  <button
                    type="button"
                    className="btn btn-secondary btn-icon reminder-card__edit"
                    aria-label={tr("reminder_edit_action")}
                    title={tr("reminder_edit_action")}
                    onClick={() => openEdit(reminder)}
                  >
                    <PencilIcon className="reminder-card__edit-icon" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="reminder-list">
          {sortedRead.map((notification, i) => (
            <NotificationCard
              key={`n-${notification.id}`}
              notification={notification}
              locale={locale}
              petLabel={petNamesLabel(notification, allPetsLabel)}
              msk={tr("reminder_msk")}
              index={i}
              deleteLabel={tr("reminder_notif_delete")}
              onDelete={() =>
                setToDelete({ kind: "notification", id: notification.id, title: notification.title })
              }
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="btn btn-primary reminder-fab"
        aria-label={tr("reminder_create")}
        onClick={() => openCreate()}
      >
        +
      </button>

      <ReminderFormDialog
        open={formOpen}
        pets={pets}
        prefill={prefill}
        onClose={() => {
          setFormOpen(false);
          setPrefill(null);
        }}
        onSaved={() => {
          void onSaved();
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={tr("delete")}
        message={tr("reminder_delete_confirm", { title: toDelete?.title ?? "" })}
        confirmLabel={tr("delete")}
        cancelLabel={tr("cancel")}
        danger
        onConfirm={() => {
          void onConfirmDelete();
        }}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}

function NotificationCard({
  notification,
  locale,
  petLabel,
  msk,
  index,
  unread,
  readLabel,
  deleteLabel,
  onRead,
  onDelete,
}: {
  notification: ReminderNotification;
  locale: Locale;
  petLabel: string;
  msk: string;
  index: number;
  unread?: boolean;
  readLabel?: string;
  deleteLabel?: string;
  onRead?: () => void;
  onDelete?: () => void;
}) {
  const body = (notification.body || "").trim();
  return (
    <motion.article
      className={`card reminder-card ${unread ? "reminder-card--unread" : "reminder-card--dismissable"}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.03 }}
    >
      {onDelete ? (
        <button type="button" className="reminder-card__close" aria-label={deleteLabel} onClick={onDelete}>
          ×
        </button>
      ) : null}
      <div className="reminder-card__main">
        <h3>{notification.title}</h3>
        <p className="reminder-card__pet">{petLabel}</p>
        {body && body !== notification.title ? <p className="reminder-card__body">{body}</p> : null}
        <p className="reminder-card__when">
          <span className="reminder-when">
            {formatReminderDateTime(notification.fired_at, locale)}
            <span className="reminder-tz">{msk}</span>
          </span>
        </p>
      </div>
      {unread && onRead && readLabel ? (
        <div className="reminder-card__actions reminder-card__actions--compact">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRead}>
            {readLabel}
          </button>
        </div>
      ) : null}
    </motion.article>
  );
}
