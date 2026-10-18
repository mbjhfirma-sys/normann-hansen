import { and, eq, gte, isNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { users, timeEntries, projectAssignments, projects } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { normalizeUsername, isValidUsername } from "@/lib/username";
import { copenhagenDateTimeToUTC, copenhagenDateString } from "@/lib/time";
import { addWeeks, fullWeekDates } from "@/lib/calendar-week";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function listCarpenters(session: AppSession, options?: { includeArchived?: boolean }) {
  requireOwner(session);
  const conditions = [eq(users.role, "carpenter")];
  if (!options?.includeArchived) conditions.push(isNull(users.archivedAt));
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
      avatarUrl: users.avatarUrl,
      phone: users.phone,
      createdAt: users.createdAt,
      archivedAt: users.archivedAt,
    })
    .from(users)
    .where(and(...conditions));
}

/** Owner-only: toggles whether a carpenter counts as "active" for default-assignment pickers (new project/Etape/Blok team, Kalender's carpenter list). Never touches their login, history, or existing project assignments. */
export async function setCarpenterArchived(session: AppSession, userId: number, archived: boolean) {
  requireOwner(session);
  const [carpenter] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "carpenter")))
    .limit(1);
  if (!carpenter) throw new Error("Employee not found");
  await db.update(users).set({ archivedAt: archived ? new Date() : null }).where(eq(users.id, carpenter.id));
}

export async function createCarpenter(
  session: AppSession,
  data: { name: string; username: string; password: string }
) {
  requireOwner(session);
  const username = normalizeUsername(data.username);
  if (!isValidUsername(username)) {
    throw new Error("Brugernavn skal være 3-30 tegn (kun bogstaver, tal og understreg)");
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (existing) {
    throw new Error("Brugernavn er allerede i brug");
  }

  const passwordHash = await hashPassword(data.password);
  const [carpenter] = await db
    .insert(users)
    .values({ name: data.name, username, passwordHash, role: "carpenter" })
    .returning({ id: users.id, name: users.name, username: users.username, role: users.role });
  return carpenter;
}

/** Owner-only: replace an employee's password without knowing their current one. Never returns or logs the value. */
export async function resetCarpenterPassword(session: AppSession, userId: number, newPassword: string) {
  requireOwner(session);
  const [carpenter] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "carpenter")))
    .limit(1);
  if (!carpenter) throw new Error("Employee not found");

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, carpenter.id));
}

/** Owner-only: rename an employee's login username (same validation as createCarpenter/updateOwnProfile). */
export async function updateCarpenterUsername(session: AppSession, userId: number, newUsername: string) {
  requireOwner(session);
  const [carpenter] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "carpenter")))
    .limit(1);
  if (!carpenter) throw new Error("Employee not found");

  const username = normalizeUsername(newUsername);
  if (!isValidUsername(username)) {
    throw new Error("Brugernavn skal være 3-30 tegn (kun bogstaver, tal og understreg)");
  }

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (existing && existing.id !== carpenter.id) {
    throw new Error("Brugernavnet er allerede i brug");
  }

  const [updated] = await db
    .update(users)
    .set({ username })
    .where(eq(users.id, carpenter.id))
    .returning({ id: users.id, username: users.username });
  return updated;
}

export async function getCarpenter(session: AppSession, userId: number) {
  requireOwner(session);
  const [carpenter] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
      avatarUrl: users.avatarUrl,
      phone: users.phone,
      createdAt: users.createdAt,
      archivedAt: users.archivedAt,
    })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "carpenter")))
    .limit(1);
  if (!carpenter) throw new Error("Employee not found");
  return carpenter;
}

// Full Mon-Sun week: a carpenter can log a weekend shift via saveMyDayEntries
// even though the Kalender grid only plans Mon-Fri, and those hours must
// still land somewhere in the weekly total rather than being silently
// dropped (fullWeekDates below used to be weekdayDates, which only covers
// Mon-Fri and quietly excluded any Sat/Sun entries from both the per-day
// breakdown and the week's totalMinutes).
const WEEKDAY_LABELS = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];

async function computeWeekHours(userId: number, weekStart: string) {
  // weekStart is a Copenhagen-local calendar date (see lib/calendar-week.ts
  // getMondayOf) - resolving the query window via copenhagenDateTimeToUTC
  // (rather than treating the string as UTC midnight) keeps entries logged
  // in the hour or two around each day/week boundary attributed to the
  // correct Copenhagen day, matching the convention in lib/time.ts.
  const start = copenhagenDateTimeToUTC(weekStart, "00:00");
  const end = copenhagenDateTimeToUTC(addWeeks(weekStart, 1), "00:00");

  const rows = await db
    .select({ startedAt: timeEntries.startedAt, endedAt: timeEntries.endedAt })
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.type, "work"),
        gte(timeEntries.startedAt, start),
        lt(timeEntries.startedAt, end)
      )
    );

  const byDate = new Map<string, number>();
  for (const row of rows) {
    if (!row.endedAt) continue;
    const dateStr = copenhagenDateString(row.startedAt);
    byDate.set(dateStr, (byDate.get(dateStr) ?? 0) + (row.endedAt.getTime() - row.startedAt.getTime()) / 60000);
  }

  const dates = fullWeekDates(weekStart);
  const days = WEEKDAY_LABELS.map((label, i) => ({ label, totalMinutes: byDate.get(dates[i]) ?? 0 }));
  const totalMinutes = days.reduce((sum, d) => sum + d.totalMinutes, 0);
  return { days, totalMinutes };
}

export async function getEmployeeWeekHours(session: AppSession, userId: number, weekStart: string) {
  requireOwner(session);
  return computeWeekHours(userId, weekStart);
}

export async function getMyWeekHours(session: AppSession, weekStart: string) {
  return computeWeekHours(session.user.id, weekStart);
}

/** Self-scoped: has the caller dismissed the one-time welcome dialog yet? */
export async function getMyWelcomeStatus(session: AppSession) {
  const [row] = await db
    .select({ welcomeSeenAt: users.welcomeSeenAt })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  return { hasSeenWelcome: row?.welcomeSeenAt != null };
}

/** Self-scoped: record that the caller has dismissed the welcome dialog, so it never shows again. */
export async function markWelcomeSeen(session: AppSession) {
  await db.update(users).set({ welcomeSeenAt: new Date() }).where(eq(users.id, session.user.id));
}

export async function getEmployeeProjects(session: AppSession, userId: number) {
  requireOwner(session);
  return db
    .select({
      id: projects.id,
      name: projects.name,
      address: projects.address,
      status: projects.status,
      startDate: projects.startDate,
      endDate: projects.endDate,
    })
    .from(projectAssignments)
    .innerJoin(projects, eq(projectAssignments.projectId, projects.id))
    .where(eq(projectAssignments.userId, userId));
}
