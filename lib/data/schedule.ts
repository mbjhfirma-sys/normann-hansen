import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { scheduleEntries, projects, users } from "@/db/schema";
import type { AppSession } from "./session";

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function getWeekSchedule(session: AppSession, weekStart: string) {
  requireOwner(session);
  const weekEnd = addDays(weekStart, 6);

  return db
    .select({
      id: scheduleEntries.id,
      projectId: scheduleEntries.projectId,
      projectName: projects.name,
      userId: scheduleEntries.userId,
      userName: users.name,
      date: scheduleEntries.date,
      startTime: scheduleEntries.startTime,
      endTime: scheduleEntries.endTime,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .innerJoin(users, eq(scheduleEntries.userId, users.id))
    .where(and(gte(scheduleEntries.date, weekStart), lte(scheduleEntries.date, weekEnd)));
}

export async function getMyWeekSchedule(session: AppSession, weekStart: string) {
  const weekEnd = addDays(weekStart, 6);

  return db
    .select({
      id: scheduleEntries.id,
      projectId: scheduleEntries.projectId,
      projectName: projects.name,
      date: scheduleEntries.date,
      startTime: scheduleEntries.startTime,
      endTime: scheduleEntries.endTime,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(
      and(eq(scheduleEntries.userId, session.user.id), gte(scheduleEntries.date, weekStart), lte(scheduleEntries.date, weekEnd))
    );
}

export async function createScheduleEntry(
  session: AppSession,
  data: { projectId: number; userId: number; date: string; startTime: string; endTime: string }
) {
  requireOwner(session);
  const [entry] = await db.insert(scheduleEntries).values(data).returning();
  return entry;
}

export async function moveScheduleEntry(
  session: AppSession,
  entryId: number,
  changes: Partial<{ projectId: number; userId: number; date: string; startTime: string; endTime: string }>
) {
  requireOwner(session);
  const [entry] = await db.update(scheduleEntries).set(changes).where(eq(scheduleEntries.id, entryId)).returning();
  if (!entry) throw new Error("Schedule entry not found");
  return entry;
}

export async function deleteScheduleEntry(session: AppSession, entryId: number) {
  requireOwner(session);
  await db.delete(scheduleEntries).where(eq(scheduleEntries.id, entryId));
}
