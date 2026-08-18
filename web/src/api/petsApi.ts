import { apiUrl, authedFetch } from "../auth";
import type { Pet, PetPayload } from "../types";
import { ApiError, apiJson, parseApiError } from "./client";
import { preparePetPhoto } from "../utils/petPhoto";
import {
  apiPetToPet,
  apiSummaryToPet,
  parsePetId,
  petToApiBody,
  unwrapPetList,
} from "../utils/petUtils";

function requirePetId(id: unknown): number {
  const parsed = parsePetId(id);
  if (parsed == null) {
    throw new ApiError("INVALID_ID", 400);
  }
  return parsed;
}

export async function fetchPets(): Promise<Pet[]> {
  const data = await apiJson<unknown>("/pets");
  return unwrapPetList(data).map((row) => apiSummaryToPet(row));
}

export async function fetchPetsFull(): Promise<Pet[]> {
  const summaries = await fetchPets();
  const ids = summaries.map((p) => parsePetId(p.id)).filter((id): id is number => id != null);
  if (ids.length === 0) return [];
  return Promise.all(ids.map((id) => fetchPet(id)));
}

export async function fetchPet(id: number): Promise<Pet> {
  const petId = requirePetId(id);
  const row = await apiJson<unknown>(`/pets/${petId}`);
  return apiPetToPet(row, petId);
}

export async function createPet(payload: PetPayload): Promise<Pet> {
  const row = await apiJson<unknown>("/pets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(petToApiBody(payload)),
  });
  const pet = apiPetToPet(row);
  requirePetId(pet.id);
  return pet;
}

export async function updatePet(id: number, payload: PetPayload): Promise<Pet> {
  const petId = requirePetId(id);
  const row = await apiJson<unknown>(`/pets/${petId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(petToApiBody(payload)),
  });
  return apiPetToPet(row, petId);
}

export async function deletePet(id: number): Promise<void> {
  const petId = requirePetId(id);
  await apiJson<void>(`/pets/${petId}`, { method: "DELETE" });
}

export async function uploadPetPhoto(id: number, file: File): Promise<string> {
  const petId = requirePetId(id);
  const image = await preparePetPhoto(file);
  const form = new FormData();
  form.append("photo", image);
  const res = await authedFetch(apiUrl(`/pets/${petId}/photo`), { method: "POST", body: form });
  if (!res.ok) throw await parseApiError(res);
  const data = (await res.json()) as { photo_url?: string };
  if (data.photo_url) {
    const path = data.photo_url.startsWith("/") ? data.photo_url : `/${data.photo_url}`;
    return apiUrl(path);
  }
  return apiUrl(`/pets/${petId}/photo`);
}

export async function downloadPetPassport(id: number, filename: string): Promise<void> {
  const petId = requirePetId(id);
  const res = await authedFetch(apiUrl(`/pets/${petId}/passport.pdf`));
  if (!res.ok) throw await parseApiError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
