"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectPhoto } from "@/lib/data/photos";
import { isLikelyImageFile } from "@/lib/is-likely-image-file";
import { compressImage } from "@/lib/compress-image";
import { notifyChange } from "@/lib/realtime";

/** Parses the upload form's combined "task:<id>" / "extra:<id>" tag select into the two separate ids createProjectPhoto expects. */
function parseTag(tag: string | null): { taskId?: number; extraWorkCaseId?: number } {
  if (!tag) return {};
  const [kind, idStr] = tag.split(":");
  const id = Number(idStr);
  if (Number.isNaN(id)) return {};
  return kind === "task" ? { taskId: id } : kind === "extra" ? { extraWorkCaseId: id } : {};
}

export async function uploadPhotoAction(projectId: number, formData: FormData) {
  const session = await requireOwnerSession();
  const file = formData.get("file") as File | null;
  const note = formData.get("note") as string | null;
  const { taskId, extraWorkCaseId } = parseTag(formData.get("tag") as string | null);

  if (!file || file.size === 0) {
    throw new Error("Vælg et billede");
  }
  if (!isLikelyImageFile(file)) {
    throw new Error("Kun billedfiler kan uploades her - brug Dokumenter til andre filtyper");
  }

  const { buffer, contentType } = await compressImage(file);
  const ext = contentType === "image/jpeg" ? "jpg" : (file.name.split(".").pop() ?? "bin");
  const baseName = file.name.replace(/\.[^./]+$/, "");
  const blob = await put(`projects/${projectId}/photos/${Date.now()}-${baseName}.${ext}`, buffer, {
    access: "public",
    contentType,
  });

  await createProjectPhoto(session, projectId, { blobUrl: blob.url, note: note || undefined, taskId, extraWorkCaseId });
  revalidatePath(`/projekter/${projectId}/kvalitetssikring`);
  notifyChange();
}
