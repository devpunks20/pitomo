import { useState, type ChangeEvent, type FormEvent } from "react";
import { CustomDatePicker } from "../ui/CustomDatePicker";
import { CustomSelect } from "../ui/CustomSelect";
import { FormField } from "../ui/FormField";
import type { PetPayload, Surgery, Treatment, Vaccination } from "../../types";
import { useToast } from "../../context/ToastContext";
import {
  emptyPetPayload,
  emptyTreatment,
  emptyVaccination,
  uid,
} from "../../utils/petUtils";
import {
  errorKeyForFieldId,
  fieldIdForErrorCode,
  findFirstInvalidPetField,
  scrollToFormField,
  type PetFormFieldId,
} from "../../utils/petFormFields";
import { resolveErrorCode } from "../../utils/errors";
import { useLocale } from "../../context/LocaleContext";

type PetFormProps = {
  initial?: PetPayload;
  initialPhotoFile?: File | null;
  onSubmit: (payload: PetPayload, photoFile?: File | null) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  loading?: boolean;
};

export function PetForm({ initial, initialPhotoFile, onSubmit, onCancel, submitLabel, loading }: PetFormProps) {
  const { tr } = useLocale();
  const { showErrorFrom } = useToast();
  const [form, setForm] = useState<PetPayload>(initial ?? emptyPetPayload());
  const [photoFile, setPhotoFile] = useState<File | null>(initialPhotoFile ?? null);
  const [photoPreview, setPhotoPreview] = useState(
    initial?.photo_url ?? (initialPhotoFile ? URL.createObjectURL(initialPhotoFile) : ""),
  );
  const [error, setError] = useState("");
  const [highlightedField, setHighlightedField] = useState<PetFormFieldId | null>(null);

  const focusField = (fieldId: PetFormFieldId) => {
    setHighlightedField(fieldId);
    scrollToFormField(fieldId);
  };

  const clearHighlight = () => {
    setHighlightedField(null);
  };

  const isHighlighted = (fieldId: PetFormFieldId) => highlightedField === fieldId;

  const update = <K extends keyof PetPayload>(key: K, value: PetPayload[K]) => {
    clearHighlight();
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const onPhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const invalidField = findFirstInvalidPetField(form);
    if (invalidField) {
      setError(tr(errorKeyForFieldId(invalidField)));
      focusField(invalidField);
      return;
    }

    setError("");
    clearHighlight();
    try {
      await onSubmit(form, photoFile);
    } catch (err) {
      const code = resolveErrorCode(err);
      const fieldId = fieldIdForErrorCode(code, form);
      if (fieldId) {
        focusField(fieldId);
      }
      showErrorFrom(err);
    }
  };

  const updateVaccination = (index: number, patch: Partial<Vaccination>) => {
    clearHighlight();
    const next = [...form.vaccinations];
    next[index] = { ...next[index], ...patch };
    update("vaccinations", next);
  };

  const updateTreatment = (index: number, patch: Partial<Treatment>) => {
    clearHighlight();
    const next = [...form.treatments];
    next[index] = { ...next[index], ...patch };
    update("treatments", next);
  };

  const updateSurgery = (index: number, patch: Partial<Surgery>) => {
    clearHighlight();
    const next = [...form.surgeries];
    next[index] = { ...next[index], ...patch };
    update("surgeries", next);
  };

  const speciesOptions = [
    { value: "", label: "—" },
    { value: tr("species_dog"), label: tr("species_dog") },
    { value: tr("species_cat"), label: tr("species_cat") },
    { value: tr("species_other"), label: tr("species_other") },
  ];

  const sexOptions = [
    { value: "", label: "—" },
    { value: tr("sex_male"), label: tr("sex_male") },
    { value: tr("sex_female"), label: tr("sex_female") },
    { value: tr("sex_unknown"), label: tr("sex_unknown") },
  ];

  const treatmentTypeOptions = [
    { value: "", label: "—" },
    { value: tr("treatment_deworming"), label: tr("treatment_deworming") },
    { value: tr("treatment_flea"), label: tr("treatment_flea") },
    { value: tr("treatment_other"), label: tr("treatment_other") },
  ];

  return (
    <form className="pet-form" onSubmit={handleSubmit}>
      <section className="pet-form__section card">
        <h3>{tr("section_basic")}</h3>
        <div className="pet-form__grid">
          <FormField label={`${tr("field_name")} *`} fieldId="name" highlighted={isHighlighted("name")}>
            <input value={form.name} onChange={(e) => update("name", e.target.value)} required />
          </FormField>
          <FormField label={tr("field_species")}>
            <CustomSelect
              value={form.species}
              onChange={(v) => update("species", v)}
              options={speciesOptions}
            />
          </FormField>
          <FormField label={tr("field_breed")}>
            <input value={form.breed} onChange={(e) => update("breed", e.target.value)} />
          </FormField>
          <FormField label={tr("field_sex")}>
            <CustomSelect value={form.sex} onChange={(v) => update("sex", v)} options={sexOptions} />
          </FormField>
          <FormField label={tr("field_color")}>
            <input value={form.color} onChange={(e) => update("color", e.target.value)} />
          </FormField>
          <FormField
            label={tr("field_birth_date")}
            fieldId="birth_date"
            highlighted={isHighlighted("birth_date")}
          >
            <CustomDatePicker
              value={form.birth_date ?? ""}
              onChange={(v) => update("birth_date", v || null)}
            />
          </FormField>
          <FormField label={tr("field_weight")}>
            <input
              type="number"
              min="0"
              step="0.1"
              value={form.weight}
              onChange={(e) => update("weight", e.target.value)}
            />
          </FormField>
          <FormField label={tr("field_photo")} className="form-field--photo">
            <div className="pet-form__photo">
              <div className="pet-form__photo-preview">
                {photoPreview ? (
                  <img src={photoPreview} alt="" />
                ) : (
                  <span aria-hidden="true">🐾</span>
                )}
              </div>
              <label className="btn btn-secondary btn-sm">
                {photoPreview ? tr("change_photo") : tr("upload_photo")}
                <input type="file" accept="image/*" hidden onChange={onPhotoChange} />
              </label>
            </div>
          </FormField>
        </div>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_identification")}</h3>
        <div className="pet-form__grid">
          <FormField label={tr("field_microchip")}>
            <input value={form.microchip} onChange={(e) => update("microchip", e.target.value)} />
          </FormField>
          <FormField label={tr("field_tattoo")}>
            <input value={form.tattoo} onChange={(e) => update("tattoo", e.target.value)} />
          </FormField>
          <FormField label={tr("field_passport_number")}>
            <input
              value={form.passport_number}
              onChange={(e) => update("passport_number", e.target.value)}
            />
          </FormField>
        </div>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_vaccinations")}</h3>
        {form.vaccinations.map((v, i) => (
          <div key={v.id ?? i} className="pet-form__block">
            <div className="pet-form__grid">
              <FormField label={tr("field_vaccine_name")}>
                <input
                  value={v.vaccine_name}
                  onChange={(e) => updateVaccination(i, { vaccine_name: e.target.value })}
                />
              </FormField>
              <FormField label={tr("field_product")}>
                <input value={v.product} onChange={(e) => updateVaccination(i, { product: e.target.value })} />
              </FormField>
              <FormField label={tr("field_batch")}>
                <input value={v.batch} onChange={(e) => updateVaccination(i, { batch: e.target.value })} />
              </FormField>
              <FormField
                label={tr("field_date")}
                fieldId={`vaccination.date.${i}`}
                highlighted={isHighlighted(`vaccination.date.${i}`)}
              >
                <CustomDatePicker
                  value={v.date}
                  onChange={(date) => updateVaccination(i, { date })}
                />
              </FormField>
              <FormField label={tr("field_dose")}>
                <input value={v.dose} onChange={(e) => updateVaccination(i, { dose: e.target.value })} />
              </FormField>
              <FormField label={tr("field_vet")}>
                <input value={v.vet} onChange={(e) => updateVaccination(i, { vet: e.target.value })} />
              </FormField>
            </div>
            {form.vaccinations.length > 1 ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  update(
                    "vaccinations",
                    form.vaccinations.filter((_, idx) => idx !== i),
                  )
                }
              >
                {tr("remove_block")}
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() =>
            update("vaccinations", [...form.vaccinations, { ...emptyVaccination(), id: uid() }])
          }
        >
          {tr("add_more")}
        </button>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_treatments")}</h3>
        {form.treatments.map((t, i) => (
          <div key={t.id ?? i} className="pet-form__block">
            <div className="pet-form__grid">
              <FormField label={tr("field_type")}>
                <CustomSelect
                  value={t.type}
                  onChange={(type) => updateTreatment(i, { type })}
                  options={treatmentTypeOptions}
                />
              </FormField>
              <FormField label={tr("field_product")}>
                <input value={t.product} onChange={(e) => updateTreatment(i, { product: e.target.value })} />
              </FormField>
              <FormField label={tr("field_substance")}>
                <input
                  value={t.substance}
                  onChange={(e) => updateTreatment(i, { substance: e.target.value })}
                />
              </FormField>
              <FormField label={tr("field_dose")}>
                <input value={t.dose} onChange={(e) => updateTreatment(i, { dose: e.target.value })} />
              </FormField>
              <FormField
                label={tr("field_date")}
                fieldId={`treatment.date.${i}`}
                highlighted={isHighlighted(`treatment.date.${i}`)}
              >
                <CustomDatePicker
                  value={t.date}
                  onChange={(date) => updateTreatment(i, { date })}
                />
              </FormField>
            </div>
            {form.treatments.length > 1 ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  update(
                    "treatments",
                    form.treatments.filter((_, idx) => idx !== i),
                  )
                }
              >
                {tr("remove_block")}
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() =>
            update("treatments", [...form.treatments, { ...emptyTreatment(), id: uid() }])
          }
        >
          {tr("add_more")}
        </button>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_surgeries")}</h3>
        {form.surgeries.length === 0 ? (
          <p className="muted" style={{ margin: "0 0 1rem" }}>
            —
          </p>
        ) : null}
        {form.surgeries.map((s, i) => (
          <div key={s.id ?? i} className="pet-form__block">
            <div className="pet-form__grid">
              <FormField label={tr("field_surgery_name")}>
                <input value={s.name} onChange={(e) => updateSurgery(i, { name: e.target.value })} />
              </FormField>
              <FormField
                label={tr("field_date")}
                fieldId={`surgery.date.${i}`}
                highlighted={isHighlighted(`surgery.date.${i}`)}
              >
                <CustomDatePicker value={s.date} onChange={(date) => updateSurgery(i, { date })} />
              </FormField>
              <FormField label={tr("field_vet")}>
                <input value={s.vet} onChange={(e) => updateSurgery(i, { vet: e.target.value })} />
              </FormField>
              <FormField label={tr("field_notes")} className="form-field--wide">
                <textarea value={s.notes} onChange={(e) => updateSurgery(i, { notes: e.target.value })} rows={2} />
              </FormField>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => update("surgeries", form.surgeries.filter((_, idx) => idx !== i))}
            >
              {tr("remove_block")}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() =>
            update("surgeries", [...form.surgeries, { id: uid(), name: "", date: "", vet: "", notes: "" }])
          }
        >
          {tr("add_more")}
        </button>
      </section>

      <FormField label={tr("field_notes")} className="card pet-form__notes">
        <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={3} />
      </FormField>

      {error ? <p className="form-error">{error}</p> : null}

      <div className="pet-form__actions">
        {onCancel ? (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading}>
            {tr("cancel")}
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? tr("saving") : submitLabel ?? tr("save")}
        </button>
      </div>
    </form>
  );
}
