import { eq } from "drizzle-orm";
import { db } from "@/db";
import { companySettings, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function getCompanySettings(session: AppSession) {
  requireOwner(session);
  const [settings] = await db.select().from(companySettings).limit(1);
  return settings ?? null;
}

export async function updateCompanySettings(
  session: AppSession,
  data: { name: string; cvr?: string; address?: string; logoUrl?: string }
) {
  requireOwner(session);
  const existing = await db.select().from(companySettings).limit(1);

  if (existing.length === 0) {
    const [created] = await db.insert(companySettings).values(data).returning();
    return created;
  }

  const [updated] = await db
    .update(companySettings)
    .set(data)
    .where(eq(companySettings.id, existing[0].id))
    .returning();
  return updated;
}

export async function updatePassword(
  session: AppSession,
  currentPassword: string,
  newPassword: string
) {
  requireOwner(session);
  const [user] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user) throw new Error("User not found");

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new Error("Forkert nuværende adgangskode");

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
}
