import { apiUrl } from "../auth";
import type { Pet, PetPayload, Surgery, Treatment, Vaccination } from "../types";
import type { Locale } from "../types";
import { t, type TranslationKey } from "../i18n/translations";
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
  id: number;
  user_id: number;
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
  id: number;
  name: string;
  species: string;
  breed: string;
  birth_date?: string | null;
  photo_url?: string;
  age_years?: number | null;
};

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

function mapPetBase(raw: ApiPet | ApiPetSummary, userId = 0): Pet {
  const full = raw as ApiPet;
  return {
    id: raw.id,
    user_id: full.user_id ?? userId,
    name: raw.name ?? "",
    species: raw.species ?? "",
    breed: raw.breed ?? "",
    birth_date: raw.birth_date ?? null,
    microchip: full.microchip ?? "",
    notes: full.notes ?? "",
    sex: full.sex ?? "",
    color: full.color ?? "",
    weight: full.weight_kg != null ? String(full.weight_kg) : "",
    photo_url: resolvePhotoUrl(raw.photo_url),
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

export function apiPetToPet(raw: ApiPet): Pet {
  return mapPetBase(raw, raw.user_id);
}

export function apiSummaryToPet(raw: ApiPetSummary): Pet {
  return mapPetBase(raw);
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

export function formatAge(birthDate: string | null | undefined, locale: Locale): string {
  if (!birthDate) return "—";
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return "—";

  const now = new Date();
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) return "—";

  if (months < 12) {
    return t(locale, "age_months" as TranslationKey, { count: Math.max(1, months) });
  }
  const years = Math.floor(months / 12);
  return t(locale, "age_years" as TranslationKey, { count: years });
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
