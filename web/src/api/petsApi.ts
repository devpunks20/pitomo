import { apiUrl, authedFetch } from "../auth";
import type { Pet, PetPayload } from "../types";
import { apiJson, parseApiError } from "./client";
import { preparePetPhoto } from "../utils/petPhoto";
import {
  apiPetToPet,
  apiSummaryToPet,
  type ApiPet,
  type ApiPetSummary,
  petToApiBody,
} from "../utils/petUtils";

export async function fetchPets(): Promise<Pet[]> {
  const rows = await apiJson<ApiPetSummary[]>("/pets");
  return rows.map(apiSummaryToPet);
}

export async function fetchPetsFull(): Promise<Pet[]> {
  const summaries = await fetchPets();
  if (summaries.length === 0) return [];
  return Promise.all(summaries.map((p) => fetchPet(p.id)));
}

export async function fetchPet(id: number): Promise<Pet> {
  const row = await apiJson<ApiPet>(`/pets/${id}`);
  return apiPetToPet(row);
}

export async function createPet(payload: PetPayload): Promise<Pet> {
  const row = await apiJson<ApiPet>("/pets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(petToApiBody(payload)),
  });
  return apiPetToPet(row);
}

export async function updatePet(id: number, payload: PetPayload): Promise<Pet> {
  const row = await apiJson<ApiPet>(`/pets/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(petToApiBody(payload)),
  });
  return apiPetToPet(row);
}

export async function deletePet(id: number): Promise<void> {
  await apiJson<void>(`/pets/${id}`, { method: "DELETE" });
}

export async function uploadPetPhoto(id: number, file: File): Promise<string> {
  const image = await preparePetPhoto(file);
  const form = new FormData();
  form.append("photo", image);
  const res = await authedFetch(apiUrl(`/pets/${id}/photo`), { method: "POST", body: form });
  if (!res.ok) throw await parseApiError(res);
  const data = (await res.json()) as { photo_url?: string };
  if (data.photo_url) {
    const path = data.photo_url.startsWith("/") ? data.photo_url : `/${data.photo_url}`;
    return apiUrl(path);
  }
  return apiUrl(`/pets/${id}/photo`);
}

export async function downloadPetPassport(id: number, filename: string): Promise<void> {
  const res = await authedFetch(apiUrl(`/pets/${id}/passport.pdf`));
  if (!res.ok) throw await parseApiError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
