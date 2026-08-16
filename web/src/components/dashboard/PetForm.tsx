import { useState, type ChangeEvent, type FormEvent } from "react";
import type { PetPayload, Surgery, Treatment, Vaccination } from "../../types";
import {
  emptyPetPayload,
  emptyTreatment,
  emptyVaccination,
  uid,
} from "../../utils/petUtils";
import { useLocale } from "../../context/LocaleContext";

type PetFormProps = {
  initial?: PetPayload;
  onSubmit: (payload: PetPayload, photoFile?: File | null) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  loading?: boolean;
};

export function PetForm({ initial, onSubmit, onCancel, submitLabel, loading }: PetFormProps) {
  const { tr } = useLocale();
  const [form, setForm] = useState<PetPayload>(initial ?? emptyPetPayload());
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(initial?.photo_url ?? "");
  const [error, setError] = useState("");

  const update = <K extends keyof PetPayload>(key: K, value: PetPayload[K]) => {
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
    if (!form.name.trim()) {
      setError(tr("required_name"));
      return;
    }
    setError("");
    await onSubmit(form, photoFile);
  };

  const updateVaccination = (index: number, patch: Partial<Vaccination>) => {
    const next = [...form.vaccinations];
    next[index] = { ...next[index], ...patch };
    update("vaccinations", next);
  };

  const updateTreatment = (index: number, patch: Partial<Treatment>) => {
    const next = [...form.treatments];
    next[index] = { ...next[index], ...patch };
    update("treatments", next);
  };

  const updateSurgery = (index: number, patch: Partial<Surgery>) => {
    const next = [...form.surgeries];
    next[index] = { ...next[index], ...patch };
    update("surgeries", next);
  };

  return (
    <form className="pet-form" onSubmit={handleSubmit}>
      <section className="pet-form__section card">
        <h3>{tr("section_basic")}</h3>
        <div className="pet-form__grid">
          <label className="form-field">
            <span>{tr("field_name")} *</span>
            <input value={form.name} onChange={(e) => update("name", e.target.value)} required />
          </label>
          <label className="form-field">
            <span>{tr("field_species")}</span>
            <select value={form.species} onChange={(e) => update("species", e.target.value)}>
              <option value="">—</option>
              <option value={tr("species_dog")}>{tr("species_dog")}</option>
              <option value={tr("species_cat")}>{tr("species_cat")}</option>
              <option value={tr("species_other")}>{tr("species_other")}</option>
            </select>
          </label>
          <label className="form-field">
            <span>{tr("field_breed")}</span>
            <input value={form.breed} onChange={(e) => update("breed", e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("field_sex")}</span>
            <select value={form.sex} onChange={(e) => update("sex", e.target.value)}>
              <option value="">—</option>
              <option value={tr("sex_male")}>{tr("sex_male")}</option>
              <option value={tr("sex_female")}>{tr("sex_female")}</option>
              <option value={tr("sex_unknown")}>{tr("sex_unknown")}</option>
            </select>
          </label>
          <label className="form-field">
            <span>{tr("field_color")}</span>
            <input value={form.color} onChange={(e) => update("color", e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("field_birth_date")}</span>
            <input
              type="date"
              value={form.birth_date ?? ""}
              onChange={(e) => update("birth_date", e.target.value || null)}
            />
          </label>
          <label className="form-field">
            <span>{tr("field_weight")}</span>
            <input
              type="number"
              min="0"
              step="0.1"
              value={form.weight}
              onChange={(e) => update("weight", e.target.value)}
            />
          </label>
          <label className="form-field form-field--photo">
            <span>{tr("field_photo")}</span>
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
          </label>
        </div>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_identification")}</h3>
        <div className="pet-form__grid">
          <label className="form-field">
            <span>{tr("field_microchip")}</span>
            <input value={form.microchip} onChange={(e) => update("microchip", e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("field_tattoo")}</span>
            <input value={form.tattoo} onChange={(e) => update("tattoo", e.target.value)} />
          </label>
          <label className="form-field">
            <span>{tr("field_passport_number")}</span>
            <input
              value={form.passport_number}
              onChange={(e) => update("passport_number", e.target.value)}
            />
          </label>
        </div>
      </section>

      <section className="pet-form__section card">
        <h3>{tr("section_vaccinations")}</h3>
        {form.vaccinations.map((v, i) => (
          <div key={v.id ?? i} className="pet-form__block">
            <div className="pet-form__grid">
              <label className="form-field">
                <span>{tr("field_vaccine_name")}</span>
                <input
                  value={v.vaccine_name}
                  onChange={(e) => updateVaccination(i, { vaccine_name: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>{tr("field_product")}</span>
                <input value={v.product} onChange={(e) => updateVaccination(i, { product: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_batch")}</span>
                <input value={v.batch} onChange={(e) => updateVaccination(i, { batch: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_date")}</span>
                <input
                  type="date"
                  value={v.date}
                  onChange={(e) => updateVaccination(i, { date: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>{tr("field_dose")}</span>
                <input value={v.dose} onChange={(e) => updateVaccination(i, { dose: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_vet")}</span>
                <input value={v.vet} onChange={(e) => updateVaccination(i, { vet: e.target.value })} />
              </label>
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
              <label className="form-field">
                <span>{tr("field_type")}</span>
                <select value={t.type} onChange={(e) => updateTreatment(i, { type: e.target.value })}>
                  <option value="">—</option>
                  <option value={tr("treatment_deworming")}>{tr("treatment_deworming")}</option>
                  <option value={tr("treatment_flea")}>{tr("treatment_flea")}</option>
                  <option value={tr("treatment_other")}>{tr("treatment_other")}</option>
                </select>
              </label>
              <label className="form-field">
                <span>{tr("field_product")}</span>
                <input value={t.product} onChange={(e) => updateTreatment(i, { product: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_substance")}</span>
                <input
                  value={t.substance}
                  onChange={(e) => updateTreatment(i, { substance: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>{tr("field_dose")}</span>
                <input value={t.dose} onChange={(e) => updateTreatment(i, { dose: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_date")}</span>
                <input
                  type="date"
                  value={t.date}
                  onChange={(e) => updateTreatment(i, { date: e.target.value })}
                />
              </label>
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
              <label className="form-field">
                <span>{tr("field_surgery_name")}</span>
                <input value={s.name} onChange={(e) => updateSurgery(i, { name: e.target.value })} />
              </label>
              <label className="form-field">
                <span>{tr("field_date")}</span>
                <input
                  type="date"
                  value={s.date}
                  onChange={(e) => updateSurgery(i, { date: e.target.value })}
                />
              </label>
              <label className="form-field">
                <span>{tr("field_vet")}</span>
                <input value={s.vet} onChange={(e) => updateSurgery(i, { vet: e.target.value })} />
              </label>
              <label className="form-field form-field--wide">
                <span>{tr("field_notes")}</span>
                <textarea value={s.notes} onChange={(e) => updateSurgery(i, { notes: e.target.value })} rows={2} />
              </label>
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

      <label className="form-field card pet-form__notes">
        <span>{tr("field_notes")}</span>
        <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} rows={3} />
      </label>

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
