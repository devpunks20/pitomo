import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createReminder, updateReminder } from "../../api/remindersApi";
import { useLocale } from "../../context/LocaleContext";
import { useToast } from "../../context/ToastContext";
import type { Pet, Reminder, ReminderIntervalUnit, ReminderLeadUnit, ReminderSuggestion, ReminderType } from "../../types";
import {
  INTERVAL_UNITS,
  LEAD_UNITS,
  REMINDER_TYPES,
  isReminderType,
  reminderTypeKey,
  reminderUnitKey,
  splitMskDateTime,
  toMskIso,
} from "../../utils/reminderUtils";
import { CustomCheckbox } from "../ui/CustomCheckbox";
import { CustomDatePicker } from "../ui/CustomDatePicker";
import { CustomSelect } from "../ui/CustomSelect";
import { CustomTimePicker } from "../ui/CustomTimePicker";
import { FormField } from "../ui/FormField";
import { parsePetId } from "../../utils/petUtils";

type FieldId = "title" | "datetime" | "interval" | "lead";

type Prefill = {
  reminder?: Reminder;
  suggestion?: ReminderSuggestion;
};

type ReminderFormDialogProps = {
  open: boolean;
  pets: Pet[];
  prefill?: Prefill | null;
  onClose: () => void;
  onSaved: (reminder: Reminder) => void;
};

type FormState = {
  type: ReminderType;
  title: string;
  petKey: string;
  date: string;
  time: string;
  once: boolean;
  intervalValue: string;
  intervalUnit: ReminderIntervalUnit;
  leadEnabled: boolean;
  leadValue: string;
  leadUnit: ReminderLeadUnit;
  notes: string;
};

function emptyForm(typeLabel: string): FormState {
  return {
    type: "vaccination",
    title: typeLabel,
    petKey: "all",
    date: "",
    time: "",
    once: true,
    intervalValue: "1",
    intervalUnit: "day",
    leadEnabled: false,
    leadValue: "1",
    leadUnit: "hour",
    notes: "",
  };
}

function formFromReminder(reminder: Reminder): FormState {
  const { date, time } = splitMskDateTime(reminder.remind_at_msk || reminder.remind_at);
  return {
    type: isReminderType(reminder.type) ? reminder.type : "custom",
    title: reminder.title,
    petKey: reminder.all_pets || reminder.pet_id == null ? "all" : String(reminder.pet_id),
    date,
    time,
    once: reminder.once,
    intervalValue: String(reminder.interval_value ?? 1),
    intervalUnit: reminder.interval_unit ?? "day",
    leadEnabled: reminder.notify_before_value != null && reminder.notify_before_unit != null,
    leadValue: String(reminder.notify_before_value ?? 1),
    leadUnit: reminder.notify_before_unit ?? "hour",
    notes: reminder.notes ?? "",
  };
}

export function ReminderFormDialog({ open, pets, prefill, onClose, onSaved }: ReminderFormDialogProps) {
  const { tr } = useLocale();
  const { showErrorFrom, showSuccess } = useToast();
  const [form, setForm] = useState<FormState>(() => emptyForm(""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [highlighted, setHighlighted] = useState<FieldId | null>(null);

  const typeLabel = (type: ReminderType) => tr(reminderTypeKey(type));

  useEffect(() => {
    if (!open) return;
    if (prefill?.reminder) {
      setForm(formFromReminder(prefill.reminder));
    } else if (prefill?.suggestion) {
      const s = prefill.suggestion;
      const type = isReminderType(s.type) ? s.type : "custom";
      setForm({
        ...emptyForm(s.title || typeLabel(type)),
        type,
        title: s.title || typeLabel(type),
        petKey: s.pet_id != null ? String(s.pet_id) : "all",
      });
    } else {
      setForm(emptyForm(tr(reminderTypeKey("vaccination"))));
    }
    setError("");
    setHighlighted(null);
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open/prefill are the reset triggers
  }, [open, prefill]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const typeOptions = useMemo(
    () => REMINDER_TYPES.map((type) => ({ value: type, label: typeLabel(type) })),
    [tr],
  );

  const petOptions = useMemo(
    () => [
      { value: "all", label: tr("reminder_all_pets") },
      ...pets.map((pet) => ({ value: String(pet.id), label: pet.name })),
    ],
    [pets, tr],
  );

  const intervalUnitOptions = useMemo(
    () => INTERVAL_UNITS.map((unit) => ({ value: unit, label: tr(reminderUnitKey(unit)) })),
    [tr],
  );

  const leadUnitOptions = useMemo(
    () => LEAD_UNITS.map((unit) => ({ value: unit, label: tr(reminderUnitKey(unit)) })),
    [tr],
  );

  if (!open) return null;

  const patch = (next: Partial<FormState>) => {
    setHighlighted(null);
    setError("");
    setForm((prev) => ({ ...prev, ...next }));
  };

  const onTypeChange = (value: string) => {
    const nextType = isReminderType(value) ? value : "custom";
    const prevDefault = typeLabel(form.type);
    const nextDefault = typeLabel(nextType);
    const title =
      !form.title.trim() || form.title.trim() === prevDefault ? nextDefault : form.title;
    patch({ type: nextType, title });
  };

  const validate = (): FieldId | null => {
    if (!form.title.trim()) return "title";
    if (!form.date || !form.time) return "datetime";
    if (!form.once) {
      const n = Number(form.intervalValue);
      if (!Number.isInteger(n) || n < 1) return "interval";
    }
    if (form.leadEnabled) {
      const n = Number(form.leadValue);
      if (!Number.isInteger(n) || n < 1) return "lead";
    }
    return null;
  };

  const errorKeyFor = (field: FieldId) => {
    if (field === "title") return "reminder_required_title";
    if (field === "datetime") return "reminder_required_datetime";
    if (field === "interval") return "reminder_required_interval";
    return "reminder_required_lead";
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = validate();
    if (invalid) {
      setError(tr(errorKeyFor(invalid)));
      setHighlighted(invalid);
      return;
    }

    const allPets = form.petKey === "all";
    const selectedPetId = allPets ? null : parsePetId(form.petKey);
    if (!allPets && selectedPetId == null) {
      setError(tr("error_INVALID_REMINDER_PET"));
      return;
    }
    const payload = {
      all_pets: allPets,
      pet_id: selectedPetId,
      type: form.type,
      title: form.title.trim(),
      notes: form.notes.trim(),
      date: form.date,
      time: form.time,
      remind_at: toMskIso(form.date, form.time),
      once: form.once,
      interval_value: form.once ? null : Number(form.intervalValue),
      interval_unit: form.once ? null : form.intervalUnit,
      notify_before_value: form.leadEnabled ? Number(form.leadValue) : null,
      notify_before_unit: form.leadEnabled ? form.leadUnit : null,
    };

    setSaving(true);
    setError("");
    try {
      const saved = prefill?.reminder
        ? await updateReminder(prefill.reminder.id, payload)
        : await createReminder(payload);
      showSuccess(prefill?.reminder ? "reminder_updated" : "reminder_created");
      onSaved(saved);
    } catch (err) {
      showErrorFrom(err);
    } finally {
      setSaving(false);
    }
  };

  const editing = Boolean(prefill?.reminder);

  return (
    <div className="reminder-dialog" role="dialog" aria-modal="true" aria-labelledby="reminder-form-title">
      <button type="button" className="confirm-dialog__backdrop" aria-label={tr("cancel")} onClick={onClose} />
      <div className="reminder-dialog__panel card">
        <div className="reminder-dialog__head">
          <h3 id="reminder-form-title">{editing ? tr("reminder_edit") : tr("reminder_new")}</h3>
        </div>
        <form className="reminder-dialog__form" onSubmit={onSubmit}>
          <div className="reminder-dialog__body">
            <div className="reminder-form-grid">
              <FormField label={tr("reminder_type")}>
                <CustomSelect value={form.type} onChange={onTypeChange} options={typeOptions} />
              </FormField>
              <FormField label={tr("reminder_pet")}>
                <CustomSelect
                  value={form.petKey}
                  onChange={(v) => patch({ petKey: v })}
                  options={petOptions}
                />
              </FormField>
              <FormField
                label={tr("reminder_title_field")}
                className="form-field--wide"
                highlighted={highlighted === "title"}
              >
                <input
                  value={form.title}
                  onChange={(e) => patch({ title: e.target.value })}
                  required
                />
              </FormField>
            </div>

            <div className="reminder-form-datetime">
              <FormField label={tr("field_date")} highlighted={highlighted === "datetime"}>
                <CustomDatePicker value={form.date} onChange={(date) => patch({ date })} />
              </FormField>
              <FormField label={tr("reminder_time")} highlighted={highlighted === "datetime"}>
                <CustomTimePicker value={form.time} onChange={(time) => patch({ time })} />
              </FormField>
            </div>

            <CustomCheckbox checked={form.once} onChange={(once) => patch({ once })}>
              {tr("reminder_once")}
            </CustomCheckbox>

            {form.once ? null : (
              <FormField label={tr("reminder_interval")} highlighted={highlighted === "interval"}>
                <div className="reminder-inline">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={form.intervalValue}
                    onChange={(e) => patch({ intervalValue: e.target.value })}
                  />
                  <CustomSelect
                    value={form.intervalUnit}
                    onChange={(v) => patch({ intervalUnit: v as ReminderIntervalUnit })}
                    options={intervalUnitOptions}
                  />
                </div>
              </FormField>
            )}

            <CustomCheckbox
              checked={form.leadEnabled}
              onChange={(leadEnabled) => patch({ leadEnabled })}
            >
              {tr("reminder_lead")}
            </CustomCheckbox>

            {form.leadEnabled ? (
              <div
                className={["form-field", highlighted === "lead" ? "form-field--error" : ""]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className="reminder-inline">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={form.leadValue}
                    onChange={(e) => patch({ leadValue: e.target.value })}
                    aria-label={tr("reminder_lead")}
                  />
                  <CustomSelect
                    value={form.leadUnit}
                    onChange={(v) => patch({ leadUnit: v as ReminderLeadUnit })}
                    options={leadUnitOptions}
                  />
                </div>
              </div>
            ) : null}

            <FormField label={tr("field_notes")} className="form-field--wide">
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            </FormField>

            {error ? <p className="form-error">{error}</p> : null}
          </div>

          <div className="reminder-dialog__actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {tr("cancel")}
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? tr("saving") : tr("save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
