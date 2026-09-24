import { eq } from "drizzle-orm";
import { db } from "@/db";
import { companySettings, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { normalizeUsername, isValidUsername } from "@/lib/username";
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
  data: { name: string; cvr?: string; address?: string; logoUrl?: string; weeklyHoursTarget?: number }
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

/**
 * The weekly-hours target used for capacity/overtime views in Kalender and
 * Medarbejdere, and for a carpenter's own progress-toward-target on Hjem.
 * No requireOwner: it's a shared, non-sensitive company constant, not
 * per-user data - a carpenter can read it, same as their own profile
 * (getOwnProfile below). Only changing it (updateWeeklyHoursTarget) stays
 * owner-only.
 */
export async function getWeeklyHoursTarget(session: AppSession): Promise<number> {
  const [settings] = await db.select({ weeklyHoursTarget: companySettings.weeklyHoursTarget }).from(companySettings).limit(1);
  // 37 = the real work week (Mon-Thu 07:00-15:00 + Fri 07:00-12:00), not a round-number guess.
  return settings?.weeklyHoursTarget ?? 37;
}

export async function updateWeeklyHoursTarget(session: AppSession, weeklyHoursTarget: number) {
  requireOwner(session);
  const existing = await db.select({ id: companySettings.id }).from(companySettings).limit(1);

  if (existing.length === 0) {
    const [created] = await db.insert(companySettings).values({ name: "Normann & Hansen", weeklyHoursTarget }).returning();
    return created;
  }

  const [updated] = await db
    .update(companySettings)
    .set({ weeklyHoursTarget })
    .where(eq(companySettings.id, existing[0].id))
    .returning();
  return updated;
}

/**
 * Kroner paid per potential-bonus hour on the time-target feature (see
 * lib/time-balance.ts computeBonusAmount). Same shape as getWeeklyHoursTarget:
 * a shared, non-sensitive company constant a carpenter can read (they need
 * it to see their own potential bonus in kroner), owner-only to change.
 */
export async function getBonusRatePerHour(session: AppSession): Promise<number> {
  const [settings] = await db.select({ bonusRatePerHour: companySettings.bonusRatePerHour }).from(companySettings).limit(1);
  return settings?.bonusRatePerHour ?? 25;
}

export async function updateBonusRatePerHour(session: AppSession, bonusRatePerHour: number) {
  requireOwner(session);
  const existing = await db.select({ id: companySettings.id }).from(companySettings).limit(1);

  if (existing.length === 0) {
    const [created] = await db.insert(companySettings).values({ name: "Normann & Hansen", bonusRatePerHour }).returning();
    return created;
  }

  const [updated] = await db
    .update(companySettings)
    .set({ bonusRatePerHour })
    .where(eq(companySettings.id, existing[0].id))
    .returning();
  return updated;
}

export async function getOwnProfile(session: AppSession) {
  const [user] = await db
    .select({ id: users.id, name: users.name, username: users.username, email: users.email, phone: users.phone })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  if (!user) throw new Error("User not found");
  return user;
}

export async function updateOwnProfile(
  session: AppSession,
  data: { name: string; email: string; phone?: string; username?: string }
) {
  const [existingEmail] = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email)).limit(1);
  if (existingEmail && existingEmail.id !== session.user.id) {
    throw new Error("E-mailadressen er allerede i brug");
  }

  let username: string | undefined;
  if (data.username !== undefined) {
    username = normalizeUsername(data.username);
    if (!isValidUsername(username)) {
      throw new Error("Ugyldigt brugernavn (mindst 3 tegn, kun små bogstaver, tal og understreg)");
    }
    const [existingUsername] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
    if (existingUsername && existingUsername.id !== session.user.id) {
      throw new Error("Brugernavnet er allerede i brug");
    }
  }

  const [updated] = await db
    .update(users)
    .set({ name: data.name, email: data.email, phone: data.phone, ...(username !== undefined ? { username } : {}) })
    .where(eq(users.id, session.user.id))
    .returning({ id: users.id, name: users.name, username: users.username, email: users.email, phone: users.phone });
  return updated;
}

/**
 * Any authenticated user - owner or carpenter - changes their OWN password.
 * Identity comes from session.user.id (server-derived), never a caller-
 * supplied id, so this can never be used to change someone else's password.
 */

/** Any authenticated user sets their own contact phone number, shown on the Kontakter page. */
export async function updateMyPhone(session: AppSession, phone: string) {
  const [updated] = await db
    .update(users)
    .set({ phone: phone.trim() || null })
    .where(eq(users.id, session.user.id))
    .returning({ id: users.id, phone: users.phone });
  return updated;
}

export async function updatePassword(
  session: AppSession,
  currentPassword: string,
  newPassword: string
) {
  const [user] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user) throw new Error("User not found");

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new Error("Forkert nuværende adgangskode");

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
}
