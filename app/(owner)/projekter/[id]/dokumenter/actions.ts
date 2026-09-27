"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectDocument } from "@/lib/data/documents";
import { notifyChange } from "@/lib/realtime";

export async function uploadDocumentAction(projectId: number, formData: FormData) {
  const session = await requireOwnerSession();
  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) {
    throw new Error("Vælg en fil");
  }

  const blob = await put(`projects/${projectId}/documents/${Date.now()}-${file.name}`, file, { access: "public" });

  await createProjectDocument(session, projectId, { blobUrl: blob.url, filename: file.name });
  revalidatePath(`/projekter/${projectId}/dokumenter`);
  notifyChange();
}
