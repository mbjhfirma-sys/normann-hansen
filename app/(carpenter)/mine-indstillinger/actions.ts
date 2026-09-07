"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { updatePassword, updateMyPhone } from "@/lib/data/settings";
import { parseChangePasswordInput, parsePhoneInput } from "./validation";

export type SettingsActionResult = { error?: string };

export async function changeOwnPasswordAction(formData: FormData): Promise<SettingsActionResult> {
  const parsed = parseChangePasswordInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireSession();
  try {
    await updatePassword(session, parsed.data.currentPassword, parsed.data.newPassword);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke skifte adgangskode" };
  }
  return {};
}

export async function updateMyPhoneAction(formData: FormData): Promise<SettingsActionResult> {
  const parsed = parsePhoneInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldigt telefonnummer" };
  }

  const session = await requireSession();
  await updateMyPhone(session, parsed.data);
  revalidatePath("/mine-indstillinger");
  revalidatePath("/mine-kontakter");
  return {};
}
