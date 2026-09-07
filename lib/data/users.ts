import { and, eq, gte, lt, ne } from "drizzle-orm";
import { db } from "@/db";
import { users, timeEntries, projectAssignments, projects } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { normalizeUsername, isValidUsername } from "@/lib/username";
import type { AppSession } from "./session";

/** Self-scoped: everyone else in the company, for the carpenter Kontakter page. */
export async function getContacts(session: AppSession) {
  return db
    .select({ id: users.id, name: users.name, role: users.role, phone: users.phone, avatarUrl: users.avatarUrl })
    .from(users)
    .where(ne(users.id, session.user.id));
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function listCarpenters(session: AppSession) {
  requireOwner(session);
  return db
    .select({ id: users.id, name: users.name, username: users.username, role: users.role, avatarUrl: users.avatarUrl, phone: users.phone, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.role, "carpenter"));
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
    })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.role, "carpenter")))
    .limit(1);
  if (!carpenter) throw new Error("Employee not found");
  return carpenter;
}

const WEEKDAY_LABELS = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag"];

async function computeWeekHours(userId: number, weekStart: string) {
  const start = new Date(weekStart + "T00:00:00Z");
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);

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

  const byDay = [0, 0, 0, 0, 0, 0, 0];
  for (const row of rows) {
    if (!row.endedAt) continue;
    const dayIndex = Math.floor((row.startedAt.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    if (dayIndex < 0 || dayIndex > 6) continue;
    byDay[dayIndex] += (row.endedAt.getTime() - row.startedAt.getTime()) / 60000;
  }

  const days = WEEKDAY_LABELS.map((label, i) => ({ label, totalMinutes: byDay[i] }));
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
