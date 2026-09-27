"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { requestMaterial } from "@/lib/data/materials";
import { notifyChange } from "@/lib/realtime";

export async function requestMaterialAction(
  projectId: number,
  data: { item: string; quantity: string; urgency?: "normal" | "urgent"; note?: string }
) {
  const session = await requireSession();
  await requestMaterial(session, projectId, data);
  revalidatePath(`/mine-projekter/${projectId}/materialer`);
  revalidatePath("/mine-materialer");
  revalidatePath("/materialer");
  notifyChange();
}
