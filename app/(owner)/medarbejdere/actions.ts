"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createCarpenter, resetCarpenterPassword, updateCarpenterUsername } from "@/lib/data/users";
import { parseCreateCarpenterInput, parseResetPasswordInput, parseUpdateUsernameInput } from "./validation";

export type CreateCarpenterResult = { error?: string };

export async function createCarpenterAction(formData: FormData): Promise<CreateCarpenterResult> {
  const parsed = parseCreateCarpenterInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await createCarpenter(session, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke oprette medarbejder" };
  }
  revalidatePath("/medarbejdere");
  return {};
}

export type ResetPasswordResult = { error?: string };

export async function resetCarpenterPasswordAction(userId: number, formData: FormData): Promise<ResetPasswordResult> {
  const parsed = parseResetPasswordInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await resetCarpenterPassword(session, userId, parsed.data.newPassword);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke nulstille adgangskode" };
  }
  return {};
}

export type UpdateUsernameResult = { error?: string };

export async function updateCarpenterUsernameAction(userId: number, formData: FormData): Promise<UpdateUsernameResult> {
  const parsed = parseUpdateUsernameInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await updateCarpenterUsername(session, userId, parsed.data.username);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke skifte brugernavn" };
  }
  revalidatePath("/medarbejdere");
  revalidatePath(`/medarbejdere/${userId}`);
  return {};
}
