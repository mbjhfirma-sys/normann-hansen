"use server";

import { requireSession } from "@/lib/data/session";
import { updatePassword } from "@/lib/data/settings";
import { parseChangePasswordInput } from "./validation";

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
