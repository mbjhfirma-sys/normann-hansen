"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectPhoto } from "@/lib/data/photos";
import { isLikelyImageFile } from "@/lib/is-likely-image-file";

export async function uploadPhotoAction(projectId: number, formData: FormData) {
  const session = await requireOwnerSession();
  const file = formData.get("file") as File | null;
  const note = formData.get("note") as string | null;

  if (!file || file.size === 0) {
    throw new Error("Vælg et billede");
  }
  if (!isLikelyImageFile(file)) {
    throw new Error("Kun billedfiler kan uploades her - brug Dokumenter til andre filtyper");
  }

  const blob = await put(`projects/${projectId}/photos/${Date.now()}-${file.name}`, file, { access: "public" });

  await createProjectPhoto(session, projectId, { blobUrl: blob.url, note: note || undefined });
  revalidatePath(`/projekter/${projectId}/kvalitetssikring`);
}
