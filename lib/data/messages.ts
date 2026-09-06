import { and, eq, or, asc, desc, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { messages, messageAttachments, messageReadCursors, users } from "@/db/schema";
import type { AppSession } from "./session";

export type MessageAttachmentInput = { blobUrl: string; filename: string; contentType: string };

export type MessageItem = {
  id: number;
  type: "broadcast" | "direct";
  senderUserId: number;
  senderName: string;
  senderAvatarUrl: string | null;
  recipientUserId: number | null;
  body: string | null;
  createdAt: Date;
  attachments: { id: number; blobUrl: string; filename: string; contentType: string }[];
};

async function attachAttachments(rows: Omit<MessageItem, "attachments">[]): Promise<MessageItem[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const attachmentRows = await db.select().from(messageAttachments).where(inArray(messageAttachments.messageId, ids));
  const byMessage = new Map<number, MessageItem["attachments"]>();
  for (const a of attachmentRows) {
    const list = byMessage.get(a.messageId) ?? [];
    list.push({ id: a.id, blobUrl: a.blobUrl, filename: a.filename, contentType: a.contentType });
    byMessage.set(a.messageId, list);
  }
  return rows.map((r) => ({ ...r, attachments: byMessage.get(r.id) ?? [] }));
}

/** Every user can read the company-wide broadcast feed — owner and carpenters alike. */
export async function getBroadcastMessages(session: AppSession): Promise<MessageItem[]> {
  const rows = await db
    .select({
      id: messages.id,
      type: messages.type,
      senderUserId: messages.senderUserId,
      senderName: users.name,
      senderAvatarUrl: users.avatarUrl,
      recipientUserId: messages.recipientUserId,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(users, eq(messages.senderUserId, users.id))
    .where(eq(messages.type, "broadcast"))
    .orderBy(asc(messages.createdAt));
  return attachAttachments(rows);
}

/**
 * Direct-message thread between the caller and `otherUserId`. Only cross-role
 * pairs exist by design (owner <-> carpenter) — a carpenter can't open a
 * thread with another carpenter, and everyone can only message the owner or
 * be messaged by them.
 */
export async function getDirectMessages(session: AppSession, otherUserId: number): Promise<MessageItem[]> {
  const [other] = await db.select({ role: users.role }).from(users).where(eq(users.id, otherUserId)).limit(1);
  if (!other) throw new Error("Bruger findes ikke");
  if (other.role === session.user.role) throw new Error("Not authorized");

  const rows = await db
    .select({
      id: messages.id,
      type: messages.type,
      senderUserId: messages.senderUserId,
      senderName: users.name,
      senderAvatarUrl: users.avatarUrl,
      recipientUserId: messages.recipientUserId,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(users, eq(messages.senderUserId, users.id))
    .where(
      and(
        eq(messages.type, "direct"),
        or(
          and(eq(messages.senderUserId, session.user.id), eq(messages.recipientUserId, otherUserId)),
          and(eq(messages.senderUserId, otherUserId), eq(messages.recipientUserId, session.user.id))
        )
      )
    )
    .orderBy(asc(messages.createdAt));
  return attachAttachments(rows);
}

export async function sendMessage(
  session: AppSession,
  data: {
    type: "broadcast" | "direct";
    recipientUserId?: number;
    body?: string;
    attachments?: MessageAttachmentInput[];
  }
) {
  const body = data.body?.trim() || undefined;
  const attachments = data.attachments ?? [];
  if (!body && attachments.length === 0) {
    throw new Error("Skriv en besked eller vedhæft en fil");
  }

  if (data.type === "broadcast") {
    if (session.user.role !== "owner") throw new Error("Not authorized");
  } else {
    if (!data.recipientUserId) throw new Error("Vælg en modtager");
    const [recipient] = await db.select({ role: users.role }).from(users).where(eq(users.id, data.recipientUserId)).limit(1);
    if (!recipient) throw new Error("Modtager findes ikke");
    if (recipient.role === session.user.role) throw new Error("Not authorized");
  }

  const [message] = await db
    .insert(messages)
    .values({
      type: data.type,
      senderUserId: session.user.id,
      recipientUserId: data.type === "broadcast" ? null : data.recipientUserId,
      body,
    })
    .returning();

  if (attachments.length > 0) {
    await db.insert(messageAttachments).values(attachments.map((a) => ({ messageId: message.id, ...a })));
  }

  return message;
}

export type ConversationSummary = {
  userId: number;
  name: string;
  avatarUrl: string | null;
  lastMessage: string | null;
  lastMessageAt: Date | null;
  lastMessageFromMe: boolean;
};

/** One row per carpenter, for the owner's conversation list, most recently active first. */
export async function listConversationsForOwner(session: AppSession): Promise<ConversationSummary[]> {
  if (session.user.role !== "owner") throw new Error("Not authorized");

  const carpenters = await db
    .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.role, "carpenter"));

  const directRows = await db
    .select({
      senderUserId: messages.senderUserId,
      recipientUserId: messages.recipientUserId,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(and(eq(messages.type, "direct"), or(eq(messages.senderUserId, session.user.id), eq(messages.recipientUserId, session.user.id))))
    .orderBy(desc(messages.createdAt));

  const lastByCarpenter = new Map<number, { body: string | null; createdAt: Date; fromMe: boolean }>();
  for (const row of directRows) {
    const otherId = row.senderUserId === session.user.id ? row.recipientUserId! : row.senderUserId;
    if (!lastByCarpenter.has(otherId)) {
      lastByCarpenter.set(otherId, { body: row.body, createdAt: row.createdAt, fromMe: row.senderUserId === session.user.id });
    }
  }

  return carpenters
    .map((c) => {
      const last = lastByCarpenter.get(c.id);
      return {
        userId: c.id,
        name: c.name,
        avatarUrl: c.avatarUrl,
        lastMessage: last?.body ?? null,
        lastMessageAt: last?.createdAt ?? null,
        lastMessageFromMe: last?.fromMe ?? false,
      };
    })
    .sort((a, b) => (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0));
}

/** The person a carpenter's direct-message tab talks to — the (single) owner. */
export async function getOwnerContact(session: AppSession): Promise<{ id: number; name: string } | null> {
  if (session.user.role !== "carpenter") throw new Error("Not authorized");
  const [owner] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.role, "owner")).limit(1);
  return owner ?? null;
}

function otherUserCondition(otherUserId: number | null) {
  return otherUserId === null ? isNull(messageReadCursors.otherUserId) : eq(messageReadCursors.otherUserId, otherUserId);
}

/** Marks a thread (broadcast when `otherUserId` is null, otherwise that direct thread) as read right now. */
export async function markThreadRead(session: AppSession, otherUserId: number | null) {
  const existing = await db
    .select({ id: messageReadCursors.id })
    .from(messageReadCursors)
    .where(and(eq(messageReadCursors.userId, session.user.id), otherUserCondition(otherUserId)))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(messageReadCursors).values({ userId: session.user.id, otherUserId, lastReadAt: new Date() });
  } else {
    await db.update(messageReadCursors).set({ lastReadAt: new Date() }).where(eq(messageReadCursors.id, existing[0].id));
  }
}

export type UnreadSummary = {
  broadcastUnreadCount: number;
  directUnreadByUserId: Record<number, number>;
  totalUnreadCount: number;
};

/** Unread counts for the nav badge and the conversation list, based on each thread's read cursor. */
export async function getUnreadSummary(session: AppSession): Promise<UnreadSummary> {
  const cursors = await db.select().from(messageReadCursors).where(eq(messageReadCursors.userId, session.user.id));
  const broadcastCursor = cursors.find((c) => c.otherUserId === null)?.lastReadAt ?? null;
  const directCursorByOther = new Map(cursors.filter((c) => c.otherUserId !== null).map((c) => [c.otherUserId!, c.lastReadAt]));

  const broadcastRows = await db
    .select({ senderUserId: messages.senderUserId, createdAt: messages.createdAt })
    .from(messages)
    .where(eq(messages.type, "broadcast"));
  const broadcastUnreadCount = broadcastRows.filter(
    (m) => m.senderUserId !== session.user.id && (!broadcastCursor || m.createdAt > broadcastCursor)
  ).length;

  const directRows = await db
    .select({ senderUserId: messages.senderUserId, createdAt: messages.createdAt })
    .from(messages)
    .where(and(eq(messages.type, "direct"), eq(messages.recipientUserId, session.user.id)));

  const directUnreadByUserId: Record<number, number> = {};
  for (const row of directRows) {
    const cursor = directCursorByOther.get(row.senderUserId);
    if (!cursor || row.createdAt > cursor) {
      directUnreadByUserId[row.senderUserId] = (directUnreadByUserId[row.senderUserId] ?? 0) + 1;
    }
  }

  const totalUnreadCount = broadcastUnreadCount + Object.values(directUnreadByUserId).reduce((sum, n) => sum + n, 0);
  return { broadcastUnreadCount, directUnreadByUserId, totalUnreadCount };
}
