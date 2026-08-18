import { apiUrl } from "../auth";
import type { Pet, PetPayload, Surgery, Treatment, Vaccination } from "../types";
import type { Locale } from "../types";
import { tCount } from "../i18n/translations";
import { isValidOptionalDate } from "./petFormFields";

type ApiVaccination = {
  id?: number;
  vaccine_name: string;
  product_name?: string;
  batch_number?: string;
  administered_at?: string | null;
  next_due_at?: string | null;
  veterinarian?: string;
  dose?: string;
  notes?: string;
};

type ApiTreatment = {
  id?: number;
  product_name: string;
  active_substance?: string;
  dose?: string;
  administered_at?: string | null;
  next_due_at?: string | null;
  veterinarian?: string;
  treatment_type?: string;
  treatment_name?: string;
  notes?: string;
};

type ApiOperation = {
  id?: number;
  name: string;
  operation_date?: string | null;
  clinic?: string;
  notes?: string;
};

export type ApiPet = {
  id?: number;
  pet_id?: number;
  user_id?: number;
  name: string;
  species: string;
  breed: string;
  birth_date?: string | null;
  microchip: string;
  notes: string;
  sex?: string;
  color?: string;
  weight_kg?: number | null;
  tattoo?: string;
  passport_number?: string;
  photo_url?: string;
  sterilized?: boolean;
  age_years?: number | null;
  vaccinations?: ApiVaccination[];
  treatments?: ApiTreatment[];
  operations?: ApiOperation[];
  created_at: string;
  updated_at: string;
};

export type ApiPetSummary = {
  id?: number;
  pet_id?: number;
  name: string;
  species: string;
  breed: string;
  birth_date?: string | null;
  photo_url?: string;
  age_years?: number | null;
};

/** Positive numeric pet id, or null if missing/invalid (including the string "undefined"). */
export function parsePetId(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.trunc(value) : null;
  }
  if (typeof value === "string" && value.trim()) {
    const n = Number(value.trim());
    return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function unwrapPetRecord(raw: unknown): Record<string, unknown> {
  const obj = asRecord(raw);
  if (!obj) return {};
  const nested = asRecord(obj.pet);
  if (nested && (nested.id != null || nested.pet_id != null || typeof nested.name === "string")) {
    return nested;
  }
  return obj;
}

export function unwrapPetList(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  const obj = asRecord(raw);
  if (!obj) return [];
  const list = obj.pets ?? obj.items ?? obj.data;
  return Array.isArray(list) ? list : [];
}

function petIdFromRecord(raw: Record<string, unknown>, fallbackId?: number): number | null {
  return parsePetId(raw.id) ?? parsePetId(raw.pet_id) ?? parsePetId(fallbackId);
}

function dateOnly(value: string | null | undefined): string {
  if (!value) return "";
  return value.length >= 10 ? value.slice(0, 10) : value;
}

function resolvePhotoUrl(url: string | undefined): string {
  if (!url) return "";
  if (url.startsWith("http") || url.startsWith("blob:")) return url;
  return apiUrl(url.startsWith("/") ? url : `/${url}`);
}

function mapVaccination(v: ApiVaccination): Vaccination {
  return {
    id: v.id != null ? String(v.id) : undefined,
    vaccine_name: v.vaccine_name ?? "",
    product: v.product_name ?? "",
    batch: v.batch_number ?? "",
    date: dateOnly(v.administered_at),
    dose: v.dose ?? "",
    vet: v.veterinarian ?? "",
  };
}

function mapTreatment(tr: ApiTreatment): Treatment {
  return {
    id: tr.id != null ? String(tr.id) : undefined,
    product: tr.product_name ?? "",
    substance: tr.active_substance ?? "",
    dose: tr.dose ?? "",
    date: dateOnly(tr.administered_at),
    type: tr.treatment_type ?? tr.treatment_name ?? "",
  };
}

function mapOperation(o: ApiOperation): Surgery {
  return {
    id: o.id != null ? String(o.id) : undefined,
    name: o.name ?? "",
    date: dateOnly(o.operation_date),
    vet: o.clinic ?? "",
    notes: o.notes ?? "",
  };
}

export function emptyVaccination(): Vaccination {
  return { vaccine_name: "", product: "", batch: "", date: "", dose: "", vet: "" };
}

export function emptyTreatment(): Treatment {
  return { product: "", substance: "", dose: "", date: "", type: "" };
}

export function emptyPetPayload(): PetPayload {
  return {
    name: "",
    species: "",
    breed: "",
    birth_date: null,
    microchip: "",
    notes: "",
    sex: "",
    color: "",
    weight: "",
    photo_url: "",
    tattoo: "",
    passport_number: "",
    vaccinations: [emptyVaccination()],
    treatments: [emptyTreatment()],
    surgeries: [],
  };
}

function mapPetBase(raw: unknown, userId = 0, fallbackId?: number): Pet {
  const record = unwrapPetRecord(raw);
  const full = record as unknown as ApiPet;
  return {
    id: petIdFromRecord(record, fallbackId) ?? 0,
    user_id: parsePetId(full.user_id) ?? userId,
    name: full.name ?? "",
    species: full.species ?? "",
    breed: full.breed ?? "",
    birth_date: dateOnly(full.birth_date) || null,
    microchip: full.microchip ?? "",
    notes: full.notes ?? "",
    sex: full.sex ?? "",
    color: full.color ?? "",
    weight: full.weight_kg != null ? String(full.weight_kg) : "",
    photo_url: resolvePhotoUrl(full.photo_url),
    tattoo: full.tattoo ?? "",
    passport_number: full.passport_number ?? "",
    vaccinations: full.vaccinations?.length
      ? full.vaccinations.map(mapVaccination)
      : [emptyVaccination()],
    treatments: full.treatments?.length ? full.treatments.map(mapTreatment) : [emptyTreatment()],
    surgeries: full.operations?.length ? full.operations.map(mapOperation) : [],
    created_at: full.created_at ?? "",
    updated_at: full.updated_at ?? "",
  };
}

export function apiPetToPet(raw: unknown, fallbackId?: number): Pet {
  const record = unwrapPetRecord(raw);
  const userId = parsePetId(record.user_id) ?? 0;
  return mapPetBase(record, userId, fallbackId);
}

export function apiSummaryToPet(raw: unknown, fallbackId?: number): Pet {
  return mapPetBase(raw, 0, fallbackId);
}

function parseWeight(weight: string): number | null {
  const trimmed = weight.trim().replace(",", ".");
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function toApiDate(date: string): string | null {
  if (!date.trim()) return null;
  const normalized = dateOnly(date);
  return isValidOptionalDate(normalized) ? normalized : null;
}

export function petToApiBody(pet: PetPayload) {
  return {
    name: pet.name,
    species: pet.species,
    breed: pet.breed,
    birth_date: pet.birth_date,
    microchip: pet.microchip,
    notes: pet.notes,
    sex: pet.sex,
    color: pet.color,
    weight_kg: parseWeight(pet.weight),
    tattoo: pet.tattoo,
    passport_number: pet.passport_number,
    vaccinations: pet.vaccinations
      .filter((v) => v.vaccine_name || v.date || v.product || v.batch || v.dose || v.vet)
      .map((v) => ({
        vaccine_name: v.vaccine_name,
        product_name: v.product,
        batch_number: v.batch,
        administered_at: toApiDate(v.date),
        veterinarian: v.vet,
        dose: v.dose,
      })),
    treatments: pet.treatments
      .filter((tr) => tr.product || tr.date || tr.substance || tr.type || tr.dose)
      .map((tr) => ({
        product_name: tr.product,
        active_substance: tr.substance,
        dose: tr.dose,
        administered_at: toApiDate(tr.date),
        treatment_type: tr.type,
      })),
    operations: pet.surgeries
      .filter((s) => s.name || s.date)
      .map((s) => ({
        name: s.name,
        operation_date: toApiDate(s.date),
        clinic: s.vet,
        notes: s.notes,
      })),
  };
}

export function formatHumanDate(value: string | null | undefined, locale: Locale): string {
  if (!value) return "—";
  const iso = value.length >= 10 ? value.slice(0, 10) : value;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "—";
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime()) || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return "—";
  }
  const formatted = new Intl.DateTimeFormat(localeDateTag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
  return formatted.replace(/\s*г\.?\s*$/u, "").trim();
}

function localeDateTag(locale: Locale): string {
  switch (locale) {
    case "en":
      return "en-US";
    case "kk":
      return "kk-KZ";
    case "zh":
      return "zh-CN";
    default:
      return "ru-RU";
  }
}

export function formatAge(birthDate: string | null | undefined, locale: Locale): string {
  if (!birthDate) return "—";
  const iso = birthDate.length >= 10 ? birthDate.slice(0, 10) : birthDate;
  const [y, m, d] = iso.split("-").map(Number);
  const birth = y && m && d ? new Date(y, m - 1, d) : new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return "—";

  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return "—";

  if (months < 12) {
    return tCount(locale, "age_months", Math.max(1, months));
  }
  const years = Math.floor(months / 12);
  return tCount(locale, "age_years", years);
}

export function speciesEmoji(species?: string | null): string {
  const s = (species ?? "").toLowerCase();
  if (s.includes("кош") || s.includes("cat")) return "🐈";
  if (s.includes("соб") || s.includes("dog")) return "🐕";
  return "🐾";
}

export function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
