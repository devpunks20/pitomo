import type { PetPayload } from "../types";
import type { PassportScanOCR } from "../api/passportScanApi";
import { emptyPetPayload, emptyTreatment, emptyVaccination, uid } from "./petUtils";
import type { TranslationKey } from "../i18n/translations";

function dateOnly(value: string | undefined): string {
  if (!value) return "";
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function mapSpecies(raw: string | undefined, tr: (key: TranslationKey) => string): string {
  if (!raw) return "";
  const s = raw.toLowerCase();
  if (s.includes("dog") || s.includes("соб") || s.includes("canis")) return tr("species_dog");
  if (s.includes("cat") || s.includes("кош") || s.includes("felis")) return tr("species_cat");
  return raw;
}

function mapSex(raw: string | undefined, tr: (key: TranslationKey) => string): string {
  if (!raw) return "";
  const s = raw.toLowerCase();
  if (s.includes("male") || s.includes("самец") || s.includes("m")) return tr("sex_male");
  if (s.includes("female") || s.includes("самка") || s.includes("f")) return tr("sex_female");
  return tr("sex_unknown");
}

export function ocrToPetPayload(
  ocr: PassportScanOCR,
  tr: (key: TranslationKey) => string,
): PetPayload {
  const base = emptyPetPayload();
  const hints = ocr.pet_hints ?? {};

  const vaccinations =
    ocr.vaccinations?.length
      ? ocr.vaccinations.map((v) => ({
          id: uid(),
          vaccine_name: v.vaccine_name ?? "",
          product: v.product_name ?? v.product ?? "",
          batch: v.batch_number ?? v.batch ?? "",
          date: dateOnly(v.administered_at ?? v.date),
          dose: v.dose ?? "",
          vet: v.veterinarian ?? v.vet ?? "",
        }))
      : base.vaccinations;

  const treatments =
    ocr.treatments?.length
      ? ocr.treatments.map((t) => ({
          id: uid(),
          type: t.treatment_name ?? t.type ?? "",
          product: t.product_name ?? t.product ?? "",
          substance: t.active_substance ?? t.substance ?? "",
          dose: t.dose ?? "",
          date: dateOnly(t.administered_at ?? t.date),
        }))
      : base.treatments;

  return {
    ...base,
    name: hints.name ?? "",
    species: mapSpecies(hints.species, tr),
    breed: hints.breed ?? "",
    sex: mapSex(hints.sex, tr),
    color: hints.color ?? "",
    microchip: hints.microchip ?? "",
    passport_number: hints.passport_number ?? "",
    tattoo: hints.tattoo ?? "",
    vaccinations,
    treatments,
    notes: hints.owner_name ? `Владелец: ${hints.owner_name}` : "",
  };
}
