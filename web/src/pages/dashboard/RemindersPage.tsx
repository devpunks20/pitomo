import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  completeReminder,
  deleteReminder,
  fetchReminderSuggestions,
  fetchReminders,
} from "../../api/remindersApi";
import { fetchPets } from "../../api/petsApi";
import { ConfirmDialog } from "../../components/dashboard/ConfirmDialog";
import { ReminderFormDialog } from "../../components/dashboard/ReminderFormDialog";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { Pet, Reminder, ReminderSuggestion, ReminderStatus } from "../../types";
import {
  formatReminderDateTime,
  isReminderOverdue,
  readDismissedSuggestions,
  reminderDisplayIso,
  reminderTypeKey,
  reminderUnitKey,
  suggestionKey,
  writeDismissedSuggestions,
} from "../../utils/reminderUtils";

export function RemindersPage() {
  const { tr, locale } = useLocale();
  const { showErrorFrom } = useToast();

  const [pets, setPets] = useState<Pet[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [suggestions, setSuggestions] = useState<ReminderSuggestion[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(() => readDismissedSuggestions());
  const [tab, setTab] = useState<ReminderStatus>("active");
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [prefill, setPrefill] = useState<{ reminder?: Reminder; suggestion?: ReminderSuggestion } | null>(
    null,
  );
  const [toDelete, setToDelete] = useState<Reminder | null>(null);

  const loadReminders = useCallback(
    async (status: ReminderStatus, silent = false) => {
      try {
        const rows = await fetchReminders(status);
        setReminders(rows);
      } catch (e) {
        if (!silent) showErrorFrom(e);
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
    fetchReminders(tab)
      .then((rows) => {
        if (!cancelled) setReminders(rows);
      })
      .catch((e) => {
        if (!cancelled) {
          showErrorFrom(e);
          setReminders([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, showErrorFrom]);

  useEffect(() => {
    const tick = () => {
      void loadReminders(tab, true);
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
  }, [loadReminders, tab]);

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
    await loadReminders(tab);
  };

  const onComplete = async (reminder: Reminder) => {
    try {
      await completeReminder(reminder.id);
      await loadReminders(tab, true);
    } catch (e) {
      showErrorFrom(e);
    }
  };

  const onConfirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteReminder(toDelete.id);
      setToDelete(null);
      await loadReminders(tab, true);
    } catch (e) {
      showErrorFrom(e);
    }
  };

  const petLabel = (reminder: Reminder) => {
    if (reminder.all_pets) return tr("reminder_all_pets");
    return reminder.pet_name || tr("reminder_all_pets");
  };

  const sorted = useMemo(() => {
    const copy = [...reminders];
    if (tab === "completed") {
      return copy.sort((a, b) =>
        (b.completed_at || reminderDisplayIso(b)).localeCompare(a.completed_at || reminderDisplayIso(a)),
      );
    }
    return copy.sort((a, b) => reminderDisplayIso(a).localeCompare(reminderDisplayIso(b)));
  }, [reminders, tab]);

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

      {loading ? (
        <p className="muted">{tr("loading")}</p>
      ) : sorted.length === 0 ? (
        tab === "active" ? (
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
        ) : (
          <p className="muted">{tr("reminder_empty_completed")}</p>
        )
      ) : (
        <div className="reminder-list">
          {sorted.map((reminder, i) => {
            const overdue = isReminderOverdue(reminder);
            return (
              <motion.article
                key={reminder.id}
                className={`card reminder-card ${overdue ? "reminder-card--overdue" : ""}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 8) * 0.03 }}
              >
                <div className="reminder-card__main">
                  <h3>{reminder.title}</h3>
                  <p className="reminder-card__pet">{petLabel(reminder)}</p>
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
                <div
                  className={`reminder-card__actions ${tab === "completed" ? "reminder-card__actions--single" : ""}`}
                >
                  {tab === "active" ? (
                    <>
                      <button type="button" className="btn btn-secondary" onClick={() => onComplete(reminder)}>
                        {tr("reminder_done")}
                      </button>
                      <button type="button" className="btn btn-secondary" onClick={() => openEdit(reminder)}>
                        {tr("reminder_edit_action")}
                      </button>
                    </>
                  ) : null}
                  <button type="button" className="btn btn-danger" onClick={() => setToDelete(reminder)}>
                    {tr("delete")}
                  </button>
                </div>
              </motion.article>
            );
          })}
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
