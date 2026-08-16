import { getStoredUser, setStoredUser } from "../auth";
import type { ProfileUpdate, User } from "../types";
import { apiJson } from "./client";

export async function fetchProfile(): Promise<User> {
  const user = await apiJson<User>("/me");
  setStoredUser(user);
  return user;
}

export async function updateProfile(data: ProfileUpdate): Promise<User> {
  const updated = await apiJson<User>("/me", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  setStoredUser(updated);
  return updated;
}
