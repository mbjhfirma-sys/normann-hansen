"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { sendMessage, markThreadRead, type MessageAttachmentInput } from "@/lib/data/messages";
import { notifyChange } from "@/lib/realtime";

export async function sendDirectMessageAction(formData: FormData) {
  const session = await requireSession();

  const recipientUserIdRaw = formData.get("recipientUserId");
  const recipientUserId = recipientUserIdRaw ? Number(recipientUserIdRaw) : undefined;
  const body = (formData.get("body") as string | null) ?? undefined;
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

  const attachments: MessageAttachmentInput[] = [];
  for (const file of files) {
    const blob = await put(`messages/${session.user.id}/${Date.now()}-${file.name}`, file, { access: "public" });
    attachments.push({ blobUrl: blob.url, filename: file.name, contentType: file.type || "application/octet-stream" });
  }

  await sendMessage(session, { type: "direct", recipientUserId, body, attachments });

  revalidatePath("/mine-beskeder");
  revalidatePath("/beskeder");
  notifyChange();
}

export async function markThreadReadAction(otherUserId: number | null) {
  const session = await requireSession();
  await markThreadRead(session, otherUserId);
  revalidatePath("/mine-beskeder");
}
