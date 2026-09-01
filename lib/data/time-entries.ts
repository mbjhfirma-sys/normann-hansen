import { and, eq, gte, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { timeEntries, projectAssignments, projects, users, scheduleEntries } from "@/db/schema";
import type { AppSession } from "./session";

export type TeamMemberStatus = "working" | "on_break" | "not_started" | "finished" | "absent";

export function deriveStatus(params: {
  now: Date;
  scheduledStart: string | null;
  todayEntries: { type: "work" | "break"; startedAt: Date; endedAt: Date | null }[];
}): TeamMemberStatus {
  const { now, scheduledStart, todayEntries } = params;

  if (todayEntries.length > 0) {
    const latest = [...todayEntries].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];
    if (latest.endedAt === null) {
      return latest.type === "work" ? "working" : "on_break";
    }
    return "finished";
  }

  if (scheduledStart) {
    const [hours, minutes] = scheduledStart.split(":").map(Number);
    const scheduledDate = new Date(now);
    scheduledDate.setHours(hours, minutes, 0, 0);
    const twoHoursMs = 2 * 60 * 60 * 1000;
    if (now.getTime() - scheduledDate.getTime() > twoHoursMs) {
      return "absent";
    }
  }

  return "not_started";
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

function startOfToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getTodayTeamStatus(session: AppSession) {
  requireOwner(session);
  const today = startOfToday();
  const now = new Date();

  const carpenters = await db.select().from(users).where(eq(users.role, "carpenter"));

  const todaySchedule = await db
    .select({
      userId: scheduleEntries.userId,
      startTime: scheduleEntries.startTime,
      projectName: projects.name,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(eq(scheduleEntries.date, today));

  const todayStart = new Date(today + "T00:00:00");
  const todayEnd = new Date(today + "T23:59:59");
  const todayEntriesData = await db
    .select({
      userId: timeEntries.userId,
      type: timeEntries.type,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      projectName: projects.name,
    })
    .from(timeEntries)
    .leftJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(and(gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));

  return carpenters.map((carpenter) => {
    const schedule = todaySchedule.find((s) => s.userId === carpenter.id);
    const entries = todayEntriesData
      .filter((e) => e.userId === carpenter.id)
      .map((e) => ({ type: e.type, startedAt: e.startedAt, endedAt: e.endedAt, projectName: e.projectName }));

    const status = deriveStatus({
      now,
      scheduledStart: schedule?.startTime ?? null,
      todayEntries: entries,
    });

    const openEntry = entries.find((e) => e.endedAt === null);

    return {
      user: { id: carpenter.id, name: carpenter.name, avatarUrl: carpenter.avatarUrl },
      status,
      currentProjectName: openEntry?.projectName ?? schedule?.projectName ?? null,
      startTime: openEntry ? openEntry.startedAt.toISOString().slice(11, 16) : null,
    };
  });
}

export async function getProjectHours(session: AppSession, projectId: number, weekStart?: string) {
  if (session.user.role !== "owner") {
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, session.user.id)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const conditions = [eq(timeEntries.projectId, projectId), eq(timeEntries.type, "work")];
  if (weekStart) {
    const start = new Date(weekStart + "T00:00:00Z");
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);
    conditions.push(gte(timeEntries.startedAt, start), lte(timeEntries.startedAt, end));
  }

  const rows = await db
    .select({
      userId: timeEntries.userId,
      userName: users.name,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .where(and(...conditions));

  const byUser = new Map<number, { userId: number; userName: string; totalMinutes: number }>();
  const now = new Date();
  for (const row of rows) {
    const endTime = row.endedAt || now;
    const minutes = (endTime.getTime() - row.startedAt.getTime()) / 60000;
    const existing = byUser.get(row.userId);
    if (existing) {
      existing.totalMinutes += minutes;
    } else {
      byUser.set(row.userId, { userId: row.userId, userName: row.userName, totalMinutes: minutes });
    }
  }

  const entries = [...byUser.values()];
  const totalMinutes = entries.reduce((sum, e) => sum + e.totalMinutes, 0);
  return { entries, totalMinutes };
}
