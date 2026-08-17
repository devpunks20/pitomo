import type { TranslationKey } from "../i18n/translations";
import type { PetPayload } from "../types";
import type { ErrorCode } from "./errors";

export type PetFormFieldId =
  | "name"
  | "birth_date"
  | `vaccination.date.${number}`
  | `treatment.date.${number}`
  | `surgery.date.${number}`;

export function isValidOptionalDate(value: string | null | undefined): boolean {
  if (value == null || value.trim() === "") return true;
  const s = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function findFirstInvalidPetField(form: PetPayload): PetFormFieldId | null {
  if (!form.name.trim()) return "name";
  if (!isValidOptionalDate(form.birth_date)) return "birth_date";

  for (let i = 0; i < form.vaccinations.length; i++) {
    if (!isValidOptionalDate(form.vaccinations[i].date)) return `vaccination.date.${i}`;
  }
  for (let i = 0; i < form.treatments.length; i++) {
    if (!isValidOptionalDate(form.treatments[i].date)) return `treatment.date.${i}`;
  }
  for (let i = 0; i < form.surgeries.length; i++) {
    if (!isValidOptionalDate(form.surgeries[i].date)) return `surgery.date.${i}`;
  }

  return null;
}

function firstInvalidVaccinationDate(form: PetPayload): PetFormFieldId | null {
  for (let i = 0; i < form.vaccinations.length; i++) {
    if (!isValidOptionalDate(form.vaccinations[i].date)) return `vaccination.date.${i}`;
  }
  return null;
}

function firstInvalidTreatmentDate(form: PetPayload): PetFormFieldId | null {
  for (let i = 0; i < form.treatments.length; i++) {
    if (!isValidOptionalDate(form.treatments[i].date)) return `treatment.date.${i}`;
  }
  return null;
}

function firstInvalidSurgeryDate(form: PetPayload): PetFormFieldId | null {
  for (let i = 0; i < form.surgeries.length; i++) {
    if (!isValidOptionalDate(form.surgeries[i].date)) return `surgery.date.${i}`;
  }
  return null;
}

export function fieldIdForErrorCode(code: ErrorCode, form: PetPayload): PetFormFieldId | null {
  switch (code) {
    case "NAME_REQUIRED":
      return "name";
    case "INVALID_BIRTH_DATE":
      return isValidOptionalDate(form.birth_date) ? null : "birth_date";
    case "INVALID_VACCINATION_DATE":
      return firstInvalidVaccinationDate(form);
    case "INVALID_TREATMENT_DATE":
      return firstInvalidTreatmentDate(form);
    case "INVALID_OPERATION_DATE":
      return firstInvalidSurgeryDate(form);
    default:
      return null;
  }
}

export function errorKeyForFieldId(fieldId: PetFormFieldId): TranslationKey {
  if (fieldId === "name") return "required_name";
  if (fieldId === "birth_date") return "error_INVALID_BIRTH_DATE";
  if (fieldId.startsWith("vaccination.")) return "error_INVALID_VACCINATION_DATE";
  if (fieldId.startsWith("treatment.")) return "error_INVALID_TREATMENT_DATE";
  if (fieldId.startsWith("surgery.")) return "error_INVALID_OPERATION_DATE";
  return "error_VALIDATION_ERROR";
}

export function scrollToFormField(fieldId: string): void {
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-field-id="${fieldId}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}
