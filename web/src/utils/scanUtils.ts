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

function mergeHintMaps(maps: Record<string, string>[]): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const hints of maps) {
    for (const [key, value] of Object.entries(hints)) {
      const trimmed = value?.trim();
      if (trimmed && !merged[key]?.trim()) merged[key] = trimmed;
    }
  }
  return merged;
}

function recordKey(record: Record<string, string>, fields: string[]): string {
  return fields.map((f) => (record[f] ?? "").trim().toLowerCase()).join("|");
}

function dedupeRecords(records: Record<string, string>[], keyFields: string[]): Record<string, string>[] {
  const seen = new Set<string>();
  const result: Record<string, string>[] = [];
  for (const record of records) {
    const key = recordKey(record, keyFields);
    if (!key.replace(/\|/g, "").trim()) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(record);
  }
  return result;
}

export function mergeOcrResults(results: PassportScanOCR[]): PassportScanOCR {
  if (results.length === 0) return {};
  if (results.length === 1) return results[0];

  const petHints = mergeHintMaps(results.map((r) => r.pet_hints ?? {}));
  const vaccinations = dedupeRecords(
    results.flatMap((r) => r.vaccinations ?? []),
    ["vaccine_name", "administered_at", "date", "batch_number", "batch"],
  );
  const treatments = dedupeRecords(
    results.flatMap((r) => r.treatments ?? []),
    ["treatment_name", "product_name", "administered_at", "date"],
  );
  const rawNotes = results
    .map((r) => (r as PassportScanOCR & { raw_notes?: string }).raw_notes?.trim())
    .filter(Boolean)
    .join("\n");

  return { pet_hints: petHints, vaccinations, treatments, ...(rawNotes ? { raw_notes: rawNotes } : {}) };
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

  const notesParts: string[] = [];
  if (hints.owner_name) notesParts.push(`Владелец: ${hints.owner_name}`);
  const rawNotes = (ocr as PassportScanOCR & { raw_notes?: string }).raw_notes?.trim();
  if (rawNotes) notesParts.push(rawNotes);

  return {
    ...base,
    name: hints.name ?? "",
    species: mapSpecies(hints.species, tr),
    breed: hints.breed ?? "",
    sex: mapSex(hints.sex, tr),
    color: hints.color ?? "",
    birth_date: hints.birth_date ? dateOnly(hints.birth_date) : null,
    microchip: hints.microchip ?? "",
    passport_number: hints.passport_number ?? "",
    tattoo: hints.tattoo ?? "",
    vaccinations: vaccinations.length ? vaccinations : base.vaccinations,
    treatments: treatments.length ? treatments : base.treatments,
    notes: notesParts.join("\n"),
  };
}
