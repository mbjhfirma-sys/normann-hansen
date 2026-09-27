"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { createProjectNote } from "@/lib/data/notes";
import { notifyChange } from "@/lib/realtime";

export async function addNoteAction(projectId: number, body: string) {
  const session = await requireSession();
  const note = await createProjectNote(session, projectId, body);
  revalidatePath(`/mine-projekter/${projectId}/noter`);
  notifyChange();
  return { id: note.id, body: note.body, createdAt: note.createdAt, userName: session.user.name ?? "" };
}
