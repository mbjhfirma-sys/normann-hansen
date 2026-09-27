"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { sendMessage, markThreadRead, type MessageAttachmentInput } from "@/lib/data/messages";
import { notifyChange } from "@/lib/realtime";

export async function sendMessageAction(formData: FormData) {
  const session = await requireOwnerSession();

  const type = formData.get("type") === "direct" ? "direct" : "broadcast";
  const recipientUserIdRaw = formData.get("recipientUserId");
  const recipientUserId = recipientUserIdRaw ? Number(recipientUserIdRaw) : undefined;
  const body = (formData.get("body") as string | null) ?? undefined;
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);

  const attachments: MessageAttachmentInput[] = [];
  for (const file of files) {
    const blob = await put(`messages/${session.user.id}/${Date.now()}-${file.name}`, file, { access: "public" });
    attachments.push({ blobUrl: blob.url, filename: file.name, contentType: file.type || "application/octet-stream" });
  }

  await sendMessage(session, { type, recipientUserId, body, attachments });

  revalidatePath("/beskeder");
  revalidatePath("/mine-beskeder");
  notifyChange();
}

export async function markThreadReadAction(otherUserId: number | null) {
  const session = await requireOwnerSession();
  await markThreadRead(session, otherUserId);
  revalidatePath("/beskeder");
}
