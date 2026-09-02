"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createCarpenter } from "@/lib/data/users";
import { parseCreateCarpenterInput } from "./validation";

export type CreateCarpenterResult = { error?: string };

export async function createCarpenterAction(formData: FormData): Promise<CreateCarpenterResult> {
  const parsed = parseCreateCarpenterInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  await createCarpenter(session, parsed.data);
  revalidatePath("/medarbejdere");
  return {};
}
