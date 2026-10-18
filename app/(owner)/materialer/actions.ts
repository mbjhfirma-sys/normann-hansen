"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import {
  decideMaterialRequest,
  deleteMaterialRequest,
  markMaterialRequestFulfilled,
  requestMaterial,
  updateMaterialRequest,
} from "@/lib/data/materials";
import { notifyChange } from "@/lib/realtime";

export async function decideMaterialRequestAction(requestId: number, decision: "approved" | "rejected") {
  const session = await requireOwnerSession();
  const request = await decideMaterialRequest(session, requestId, decision);
  revalidatePath("/materialer");
  revalidatePath(`/projekter/${request.projectId}/materialer`);
  notifyChange();
}

export async function markFulfilledAction(requestId: number) {
  const session = await requireOwnerSession();
  const request = await markMaterialRequestFulfilled(session, requestId);
  revalidatePath("/materialer");
  revalidatePath(`/projekter/${request.projectId}/materialer`);
  notifyChange();
}

export async function createMaterialRequestAction(
  projectId: number,
  data: { item: string; quantity: string; urgency?: "normal" | "urgent"; note?: string }
) {
  const session = await requireOwnerSession();
  await requestMaterial(session, projectId, data);
  revalidatePath("/materialer");
  revalidatePath(`/projekter/${projectId}/materialer`);
  notifyChange();
}

export async function updateMaterialRequestAction(
  requestId: number,
  data: { item: string; quantity: string; urgency?: "normal" | "urgent"; note?: string }
) {
  const session = await requireOwnerSession();
  const request = await updateMaterialRequest(session, requestId, { ...data, note: data.note ?? null });
  revalidatePath("/materialer");
  revalidatePath(`/projekter/${request.projectId}/materialer`);
  notifyChange();
}

export async function deleteMaterialRequestAction(requestId: number) {
  const session = await requireOwnerSession();
  const request = await deleteMaterialRequest(session, requestId);
  revalidatePath("/materialer");
  revalidatePath(`/projekter/${request.projectId}/materialer`);
  notifyChange();
}
