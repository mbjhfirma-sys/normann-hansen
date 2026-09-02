"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { updateCompanySettings, updatePassword } from "@/lib/data/settings";
import { parseCompanySettingsInput, parseChangePasswordInput } from "./validation";

export type SettingsActionResult = { error?: string };

export async function updateCompanySettingsAction(formData: FormData): Promise<SettingsActionResult> {
  const parsed = parseCompanySettingsInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  await updateCompanySettings(session, parsed.data);
  revalidatePath("/indstillinger");
  return {};
}

export async function updatePasswordAction(formData: FormData): Promise<SettingsActionResult> {
  const parsed = parseChangePasswordInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await updatePassword(session, parsed.data.currentPassword, parsed.data.newPassword);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke skifte adgangskode" };
  }
  return {};
}
