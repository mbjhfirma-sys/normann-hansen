import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, lte } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { timeEntries, timeEntryActivity, projectAssignments, projects, users, scheduleEntries, extraWorkCases } from "@/db/schema";
import type { AppSession } from "./session";
import { canLogExtraWork, getExtraWorkCaseById } from "./extra-work";
import {
  copenhagenMinutesSinceMidnight,
  copenhagenDateString,
  formatCopenhagenTime,
  copenhagenDateTimeToUTC,
} from "@/lib/time";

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
    const [schedHours, schedMinutes] = scheduledStart.split(":").map(Number);
    const scheduledMinutes = schedHours * 60 + schedMinutes;
    const nowMinutes = copenhagenMinutesSinceMidnight(now);
    if (nowMinutes - scheduledMinutes > 120) {
      return "absent";
    }
  }

  return "not_started";
}

export type DailyLogStatus = "logged" | "not_started" | "absent";

/**
 * Replaces deriveStatus for the batch-entry model: there's no more "open"
 * entry to distinguish working/on_break/finished, only whether anything's
 * been saved for the day at all. Same 120-minute late threshold as before.
 */
export function deriveDailyLogStatus(now: Date, scheduledStart: string | null, hasLoggedToday: boolean): DailyLogStatus {
  if (hasLoggedToday) return "logged";
  if (scheduledStart) {
    const [schedHours, schedMinutes] = scheduledStart.split(":").map(Number);
    const scheduledMinutes = schedHours * 60 + schedMinutes;
    const nowMinutes = copenhagenMinutesSinceMidnight(now);
    if (nowMinutes - scheduledMinutes > 120) {
      return "absent";
    }
  }
  return "not_started";
}

export type DaySavedEntry = { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number };
export type ScheduledDayProject = { id: number; name: string; startTime: string; endTime: string };

export async function getMyDayStatus(session: AppSession, date?: string) {
  const targetDate = date ?? copenhagenDateString(new Date());
  const now = new Date();

  const todaySchedule = await db
    .select({
      startTime: scheduleEntries.startTime,
      endTime: scheduleEntries.endTime,
      projectId: scheduleEntries.projectId,
      projectName: projects.name,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(and(eq(scheduleEntries.userId, session.user.id), eq(scheduleEntries.date, targetDate)));

  const earliestStart = todaySchedule.length > 0 ? [...todaySchedule.map((s) => s.startTime)].sort()[0] : null;

  const dayStart = copenhagenDateTimeToUTC(targetDate, "00:00");
  const dayEnd = copenhagenDateTimeToUTC(targetDate, "23:59");
  const rows = await db
    .select({
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      projectId: timeEntries.projectId,
      projectName: projects.name,
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
      approvalStatus: timeEntries.approvalStatus,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
    .where(
      and(
        eq(timeEntries.userId, session.user.id),
        eq(timeEntries.type, "work"),
        isNotNull(timeEntries.endedAt),
        gte(timeEntries.startedAt, dayStart),
        lte(timeEntries.startedAt, dayEnd)
      )
    );

  const hasLoggedToday = rows.length > 0;
  const status = deriveDailyLogStatus(now, earliestStart, hasLoggedToday);
  const locked = rows.some((r) => r.approvalStatus === "approved");

  const entries: DaySavedEntry[] = rows.map((r) => ({
    projectId: r.extraWorkCaseId != null ? null : r.projectId,
    extraWorkCaseId: r.extraWorkCaseId,
    name: r.extraWorkCaseId != null ? (r.extraWorkCaseTitle ?? "") : r.projectName,
    hours: (r.endedAt!.getTime() - r.startedAt.getTime()) / 3600000,
  }));
  const totalMinutesToday = entries.reduce((sum, e) => sum + e.hours * 60, 0);

  const scheduledProjects: ScheduledDayProject[] = [
    ...new Map(
      todaySchedule.map((s) => [s.projectId, { id: s.projectId, name: s.projectName, startTime: s.startTime, endTime: s.endTime }])
    ).values(),
  ];

  return { status, date: targetDate, entries, totalMinutesToday, locked, scheduledProjects };
}

export type DayEntryInput = { projectId?: number; extraWorkCaseId?: number; hours: number };

function dayEntryKey(projectId: number | null, extraWorkCaseId: number | null): string {
  return extraWorkCaseId != null ? `extra:${extraWorkCaseId}` : `project:${projectId}`;
}

/**
 * Reconciles the caller's time_entries for `date` against `items`: updates
 * matching rows' hours (by project or case), inserts new ones, deletes rows
 * for items no longer present. This is the single function behind both the
 * first save of the day and any later edit - calling it again with a
 * different list just reconciles against whatever's already there.
 */
export async function saveMyDayEntries(session: AppSession, date: string, items: DayEntryInput[]): Promise<void> {
  if (date !== copenhagenDateString(new Date())) {
    throw new Error("Kun dagens timer kan redigeres");
  }

  const dayStart = copenhagenDateTimeToUTC(date, "00:00");
  const dayEnd = copenhagenDateTimeToUTC(date, "23:59");
  const existing = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, session.user.id),
        eq(timeEntries.type, "work"),
        isNotNull(timeEntries.endedAt),
        gte(timeEntries.startedAt, dayStart),
        lte(timeEntries.startedAt, dayEnd)
      )
    );

  if (existing.some((e) => e.approvalStatus === "approved")) {
    throw new Error("Dagens timer er allerede godkendt og kan ikke længere ændres");
  }

  const existingByKey = new Map(existing.map((e) => [dayEntryKey(e.projectId, e.extraWorkCaseId), e]));
  const keptKeys = new Set<string>();

  for (const item of items) {
    if (item.hours <= 0) continue;

    let resolvedProjectId: number;
    let resolvedExtraWorkCaseId: number | null;
    let bonusEligible: boolean;

    if (item.extraWorkCaseId != null) {
      const workCase = await getExtraWorkCaseById(item.extraWorkCaseId);
      if (!workCase) throw new Error("Ekstraopgave findes ikke");
      const allowed = await canLogExtraWork(session.user.id, workCase.projectId);
      if (!allowed) throw new Error("Not authorized");
      resolvedProjectId = workCase.projectId;
      resolvedExtraWorkCaseId = workCase.id;
      bonusEligible = false;
    } else {
      if (item.projectId == null) throw new Error("Projekt eller ekstraopgave er påkrævet");
      const [assignment] = await db
        .select()
        .from(projectAssignments)
        .where(and(eq(projectAssignments.projectId, item.projectId), eq(projectAssignments.userId, session.user.id)))
        .limit(1);
      if (!assignment) throw new Error("Not authorized");
      resolvedProjectId = item.projectId;
      resolvedExtraWorkCaseId = null;
      bonusEligible = true;
    }

    const key = dayEntryKey(resolvedProjectId, resolvedExtraWorkCaseId);
    keptKeys.add(key);
    const startedAt = copenhagenDateTimeToUTC(date, "07:00");
    const endedAt = new Date(startedAt.getTime() + item.hours * 3600000);
    const existingRow = existingByKey.get(key);

    if (existingRow) {
      await db.update(timeEntries).set({ startedAt, endedAt }).where(eq(timeEntries.id, existingRow.id));
    } else {
      await db.insert(timeEntries).values({
        userId: session.user.id,
        projectId: resolvedProjectId,
        type: "work",
        startedAt,
        endedAt,
        extraWorkCaseId: resolvedExtraWorkCaseId,
        bonusEligible,
      });
    }
  }

  const toDelete = existing.filter((e) => !keptKeys.has(dayEntryKey(e.projectId, e.extraWorkCaseId)));
  if (toDelete.length > 0) {
    await db.delete(timeEntries).where(
      inArray(
        timeEntries.id,
        toDelete.map((e) => e.id)
      )
    );
  }
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

function startOfToday(): string {
  return copenhagenDateString(new Date());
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
      projectId: scheduleEntries.projectId,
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
      projectId: timeEntries.projectId,
      projectName: projects.name,
    })
    .from(timeEntries)
    .leftJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(and(gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));

  return carpenters.map((carpenter) => {
    const schedule = todaySchedule.find((s) => s.userId === carpenter.id);
    const entries = todayEntriesData
      .filter((e) => e.userId === carpenter.id)
      .map((e) => ({
        type: e.type,
        startedAt: e.startedAt,
        endedAt: e.endedAt,
        projectId: e.projectId,
        projectName: e.projectName,
      }));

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
      currentProjectId: openEntry?.projectId ?? schedule?.projectId ?? null,
      startTime: openEntry ? formatCopenhagenTime(openEntry.startedAt) : null,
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
  let windowEnd: Date | undefined;
  if (weekStart) {
    const start = new Date(weekStart + "T00:00:00Z");
    windowEnd = new Date(start);
    windowEnd.setUTCDate(windowEnd.getUTCDate() + 7);
    conditions.push(gte(timeEntries.startedAt, start), lt(timeEntries.startedAt, windowEnd));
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
  let cutoff = now;
  if (windowEnd && windowEnd < now) {
    cutoff = windowEnd;
  }
  for (const row of rows) {
    const endTime = row.endedAt || cutoff;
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

function yesterdayDate(): string {
  const todayStr = copenhagenDateString(new Date());
  const d = new Date(todayStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function getTodayTotalMinutes(session: AppSession): Promise<number> {
  requireOwner(session);
  const today = startOfToday();
  const todayStart = new Date(today + "T00:00:00");
  const todayEnd = new Date(today + "T23:59:59");

  const entries = await db
    .select()
    .from(timeEntries)
    .where(and(eq(timeEntries.type, "work"), gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));

  const now = new Date();
  return entries.reduce((sum, e) => sum + ((e.endedAt ?? now).getTime() - e.startedAt.getTime()) / 60000, 0);
}

export async function getMissingRegistrations(session: AppSession) {
  requireOwner(session);
  const yesterday = yesterdayDate();

  const scheduled = await db
    .select({ userId: scheduleEntries.userId, userName: users.name })
    .from(scheduleEntries)
    .innerJoin(users, eq(scheduleEntries.userId, users.id))
    .where(eq(scheduleEntries.date, yesterday));

  const uniqueScheduled = [...new Map(scheduled.map((s) => [s.userId, s])).values()];
  if (uniqueScheduled.length === 0) return [];

  const yStart = new Date(yesterday + "T00:00:00");
  const yEnd = new Date(yesterday + "T23:59:59");
  const entries = await db
    .select({ userId: timeEntries.userId })
    .from(timeEntries)
    .where(and(gte(timeEntries.startedAt, yStart), lte(timeEntries.startedAt, yEnd)));
  const registeredUserIds = new Set(entries.map((e) => e.userId));

  return uniqueScheduled.filter((s) => !registeredUserIds.has(s.userId));
}

function logTimeEntryActivity(
  session: AppSession,
  action: "created" | "updated" | "approved",
  entry: { userId: number; projectId: number; startedAt: Date }
) {
  return db.insert(timeEntryActivity).values({
    action,
    actorUserId: session.user.id,
    targetUserId: entry.userId,
    projectId: entry.projectId,
    date: copenhagenDateString(entry.startedAt),
  });
}

/**
 * Resolves an owner-supplied extraWorkCaseId into the classification fields a
 * time entry actually stores. The case's own projectId always wins over
 * whatever projectId the caller passed - this is what stops a manual entry
 * from pairing workType=normal semantics with an extra-work case's number, or
 * attaching a case from one project's tree to a time entry on another.
 */
async function resolveExtraWork(extraWorkCaseId: number | null | undefined) {
  if (extraWorkCaseId == null) {
    return { extraWorkCaseId: null as number | null, bonusEligible: true };
  }
  const workCase = await getExtraWorkCaseById(extraWorkCaseId);
  if (!workCase) throw new Error("Ekstraopgave findes ikke");
  return { projectId: workCase.projectId, extraWorkCaseId: workCase.id, bonusEligible: false };
}

export async function updateTimeEntry(
  session: AppSession,
  entryId: number,
  changes: { date: string; startTime: string; endTime: string; activity?: string; extraWorkCaseId?: number | null }
) {
  requireOwner(session);
  const startedAt = copenhagenDateTimeToUTC(changes.date, changes.startTime);
  const endedAt = copenhagenDateTimeToUTC(changes.date, changes.endTime);

  const classification =
    changes.extraWorkCaseId !== undefined ? await resolveExtraWork(changes.extraWorkCaseId) : {};

  const [entry] = await db
    .update(timeEntries)
    .set({ startedAt, endedAt, activity: changes.activity, ...classification })
    .where(eq(timeEntries.id, entryId))
    .returning();
  if (!entry) throw new Error("Time entry not found");
  await logTimeEntryActivity(session, "updated", entry);
  return entry;
}

export async function createTimeEntry(
  session: AppSession,
  data: {
    userId: number;
    projectId: number;
    date: string;
    startTime: string;
    endTime: string;
    activity?: string;
    extraWorkCaseId?: number;
  }
) {
  requireOwner(session);
  const { projectId, extraWorkCaseId, bonusEligible } = {
    projectId: data.projectId,
    ...(await resolveExtraWork(data.extraWorkCaseId)),
  };
  const startedAt = copenhagenDateTimeToUTC(data.date, data.startTime);
  const endedAt = copenhagenDateTimeToUTC(data.date, data.endTime);
  const [entry] = await db
    .insert(timeEntries)
    .values({ userId: data.userId, projectId, type: "work", startedAt, endedAt, activity: data.activity, extraWorkCaseId, bonusEligible })
    .returning();
  await logTimeEntryActivity(session, "created", entry);
  return entry;
}

function weekEndOf(weekStart: string): string {
  const d = new Date(weekStart + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}

export async function listWeekTimeEntriesForReview(session: AppSession, weekStart: string) {
  requireOwner(session);
  const start = copenhagenDateTimeToUTC(weekStart, "00:00");
  const end = copenhagenDateTimeToUTC(weekEndOf(weekStart), "23:59");

  return db
    .select({
      id: timeEntries.id,
      userId: timeEntries.userId,
      userName: users.name,
      userAvatarUrl: users.avatarUrl,
      projectId: timeEntries.projectId,
      projectName: projects.name,
      parentProjectId: projects.parentProjectId,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      activity: timeEntries.activity,
      approvalStatus: timeEntries.approvalStatus,
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
    .where(
      and(
        eq(timeEntries.type, "work"),
        isNotNull(timeEntries.endedAt),
        gte(timeEntries.startedAt, start),
        lte(timeEntries.startedAt, end)
      )
    )
    .orderBy(desc(timeEntries.startedAt));
}

export async function approveTimeEntries(session: AppSession, entryIds: number[]) {
  requireOwner(session);
  if (entryIds.length === 0) return;
  const approved = await db
    .update(timeEntries)
    .set({ approvalStatus: "approved" })
    .where(inArray(timeEntries.id, entryIds))
    .returning();
  await Promise.all(approved.map((entry) => logTimeEntryActivity(session, "approved", entry)));
}

const actorUsers = alias(users, "time_activity_actor_users");
const targetUsers = alias(users, "time_activity_target_users");

export async function getRecentTimeEntryActivity(session: AppSession, limit = 8) {
  requireOwner(session);
  return db
    .select({
      id: timeEntryActivity.id,
      action: timeEntryActivity.action,
      actorName: actorUsers.name,
      targetName: targetUsers.name,
      projectName: projects.name,
      date: timeEntryActivity.date,
      createdAt: timeEntryActivity.createdAt,
    })
    .from(timeEntryActivity)
    .innerJoin(actorUsers, eq(timeEntryActivity.actorUserId, actorUsers.id))
    .innerJoin(targetUsers, eq(timeEntryActivity.targetUserId, targetUsers.id))
    .innerJoin(projects, eq(timeEntryActivity.projectId, projects.id))
    .orderBy(desc(timeEntryActivity.createdAt))
    .limit(limit);
}

export async function getMyStatus(session: AppSession) {
  const today = startOfToday();
  const now = new Date();

  const todaySchedule = await db
    .select({ startTime: scheduleEntries.startTime, projectId: scheduleEntries.projectId, projectName: projects.name })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(and(eq(scheduleEntries.userId, session.user.id), eq(scheduleEntries.date, today)));

  const earliestStart = todaySchedule.length > 0 ? [...todaySchedule.map((s) => s.startTime)].sort()[0] : null;

  const todayStart = new Date(today + "T00:00:00");
  const todayEnd = new Date(today + "T23:59:59");
  const todayEntries = await db
    .select({
      id: timeEntries.id,
      type: timeEntries.type,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      projectId: timeEntries.projectId,
      projectName: projects.name,
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
    .where(
      and(eq(timeEntries.userId, session.user.id), gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd))
    );

  const status = deriveStatus({ now, scheduledStart: earliestStart, todayEntries });
  const openEntry = todayEntries.find((e) => e.endedAt === null) ?? null;
  const totalWorkMinutesToday = todayEntries
    .filter((e) => e.type === "work")
    .reduce((sum, e) => sum + ((e.endedAt ?? now).getTime() - e.startedAt.getTime()) / 60000, 0);

  return {
    status,
    openEntry: openEntry
      ? {
          id: openEntry.id,
          type: openEntry.type,
          projectId: openEntry.projectId,
          projectName: openEntry.projectName,
          startedAt: openEntry.startedAt,
          extraWorkCaseId: openEntry.extraWorkCaseId,
          extraWorkCaseTitle: openEntry.extraWorkCaseTitle,
        }
      : null,
    // Dedupe by project: a carpenter with two shifts on the same project today
    // (e.g. a split morning/afternoon booking) would otherwise list it twice.
    scheduledProjects: [...new Map(todaySchedule.map((s) => [s.projectId, { id: s.projectId, name: s.projectName }])).values()],
    totalWorkMinutesToday,
  };
}

async function getOpenEntry(userId: number) {
  const [entry] = await db
    .select()
    .from(timeEntries)
    .where(and(eq(timeEntries.userId, userId), isNull(timeEntries.endedAt)))
    .limit(1);
  return entry ?? null;
}

/**
 * extraWorkCaseId, when given, always wins over projectId for what gets
 * stored: the case's own project is looked up server-side and the caller's
 * projectId is ignored, so a client can never pair a case with a mismatched
 * project. Normal work (no case) still requires a project_assignments row on
 * projectId exactly, unchanged from before this feature existed.
 */
export async function clockIn(session: AppSession, projectId: number, extraWorkCaseId?: number) {
  const open = await getOpenEntry(session.user.id);
  if (open) throw new Error("Already clocked in");

  let resolvedProjectId = projectId;
  let resolvedExtraWorkCaseId: number | null = null;
  let bonusEligible = true;

  if (extraWorkCaseId != null) {
    const workCase = await getExtraWorkCaseById(extraWorkCaseId);
    if (!workCase) throw new Error("Ekstraopgave findes ikke");
    if (workCase.status !== "open") throw new Error("Ekstraopgaven er lukket");
    const allowed = await canLogExtraWork(session.user.id, workCase.projectId);
    if (!allowed) throw new Error("Not authorized");
    resolvedProjectId = workCase.projectId;
    resolvedExtraWorkCaseId = workCase.id;
    bonusEligible = false;
  } else {
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(eq(projectAssignments.projectId, resolvedProjectId), eq(projectAssignments.userId, session.user.id)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const [entry] = await db
    .insert(timeEntries)
    .values({
      userId: session.user.id,
      projectId: resolvedProjectId,
      type: "work",
      startedAt: new Date(),
      extraWorkCaseId: resolvedExtraWorkCaseId,
      bonusEligible,
    })
    .returning();
  return entry;
}

export async function startBreak(session: AppSession) {
  const open = await getOpenEntry(session.user.id);
  if (!open || open.type !== "work") throw new Error("No open work entry");

  const now = new Date();
  await db.update(timeEntries).set({ endedAt: now }).where(eq(timeEntries.id, open.id));
  const [entry] = await db
    .insert(timeEntries)
    .values({
      userId: session.user.id,
      projectId: open.projectId,
      type: "break",
      startedAt: now,
      extraWorkCaseId: open.extraWorkCaseId,
      bonusEligible: open.bonusEligible,
    })
    .returning();
  return entry;
}

export async function endBreak(session: AppSession) {
  const open = await getOpenEntry(session.user.id);
  if (!open || open.type !== "break") throw new Error("No open break entry");

  const now = new Date();
  await db.update(timeEntries).set({ endedAt: now }).where(eq(timeEntries.id, open.id));
  const [entry] = await db
    .insert(timeEntries)
    .values({
      userId: session.user.id,
      projectId: open.projectId,
      type: "work",
      startedAt: now,
      extraWorkCaseId: open.extraWorkCaseId,
      bonusEligible: open.bonusEligible,
    })
    .returning();
  return entry;
}

export async function clockOut(session: AppSession) {
  const open = await getOpenEntry(session.user.id);
  if (!open) throw new Error("Nothing to clock out of");

  const [entry] = await db
    .update(timeEntries)
    .set({ endedAt: new Date() })
    .where(eq(timeEntries.id, open.id))
    .returning();
  return entry;
}
