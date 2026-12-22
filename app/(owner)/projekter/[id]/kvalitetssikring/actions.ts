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
  const files = formData.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  const note = formData.get("note") as string | null;
  const { taskId, extraWorkCaseId } = parseTag(formData.get("tag") as string | null);

  if (files.length === 0) {
    throw new Error("Vælg et billede");
  }
  for (const file of files) {
    if (!isLikelyImageFile(file)) {
      throw new Error("Kun billedfiler kan uploades her - brug Dokumenter til andre filtyper");
    }
  }

  // Sequential, not Promise.all: each upload already does its own CPU-bound
  // compression work, so running several at once just contends for the same
  // resources instead of actually finishing sooner.
  for (const [i, file] of files.entries()) {
    const { buffer, contentType } = await compressImage(file);
    const ext = contentType === "image/jpeg" ? "jpg" : (file.name.split(".").pop() ?? "bin");
    const baseName = file.name.replace(/\.[^./]+$/, "");
    // Index suffix: several same-named files in one batch would otherwise
    // collide if compression is fast enough to share a Date.now() millisecond.
    const blob = await put(`projects/${projectId}/photos/${Date.now()}-${i}-${baseName}.${ext}`, buffer, {
      access: "public",
      contentType,
    });
    await createProjectPhoto(session, projectId, { blobUrl: blob.url, note: note || undefined, taskId, extraWorkCaseId });
  }

  revalidatePath(`/projekter/${projectId}/kvalitetssikring`);
  notifyChange();
}
