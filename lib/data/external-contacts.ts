import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { externalContacts } from "@/db/schema";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

/** Any authenticated user - shown alongside real accounts on the Kontakter page. */
export async function listExternalContacts(session: AppSession) {
  return db.select().from(externalContacts).orderBy(asc(externalContacts.name));
}

export async function createExternalContact(
  session: AppSession,
  data: { name: string; title?: string; phone?: string }
) {
  requireOwner(session);
  const name = data.name.trim();
  if (!name) throw new Error("Navn er påkrævet");

  const [created] = await db
    .insert(externalContacts)
    .values({ name, title: data.title?.trim() || null, phone: data.phone?.trim() || null })
    .returning();
  return created;
}

export async function deleteExternalContact(session: AppSession, id: number) {
  requireOwner(session);
  await db.delete(externalContacts).where(eq(externalContacts.id, id));
}
