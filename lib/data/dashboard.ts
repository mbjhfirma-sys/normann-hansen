import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { timeEntries, projectPhotos, projectNotes, projects, tasks, users, extraWorkCases } from "@/db/schema";
import { formatCopenhagenTime, formatCopenhagenDayLabel } from "@/lib/time";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export type ActivityItem = {
  id: string;
  message: string;
  timeLabel: string;
  at: Date;
};

/**
 * Merges the three real, timestamped events this app already records
 * (logged hours, photo uploads, note additions) into one recency-ordered
 * feed. Task completion isn't included: `tasks` has no timestamp column.
 */
export async function getRecentActivity(session: AppSession, limit = 6): Promise<ActivityItem[]> {
  requireOwner(session);

  const [loggedHours, photos, notes] = await Promise.all([
    db
      .select({
        userName: users.name,
        projectName: projects.name,
        extraWorkCaseTitle: extraWorkCases.title,
        at: timeEntries.startedAt,
      })
      .from(timeEntries)
      .innerJoin(users, eq(timeEntries.userId, users.id))
      .innerJoin(projects, eq(timeEntries.projectId, projects.id))
      .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
      .where(eq(timeEntries.type, "work"))
      .orderBy(desc(timeEntries.startedAt))
      .limit(limit),
    db
      .select({
        userName: users.name,
        projectName: projects.name,
        at: projectPhotos.createdAt,
      })
      .from(projectPhotos)
      .innerJoin(users, eq(projectPhotos.userId, users.id))
      .innerJoin(projects, eq(projectPhotos.projectId, projects.id))
      .orderBy(desc(projectPhotos.createdAt))
      .limit(limit),
    db
      .select({
        userName: users.name,
        projectName: projects.name,
        at: projectNotes.createdAt,
      })
      .from(projectNotes)
      .innerJoin(users, eq(projectNotes.userId, users.id))
      .innerJoin(projects, eq(projectNotes.projectId, projects.id))
      .orderBy(desc(projectNotes.createdAt))
      .limit(limit),
  ]);

  const merged = [
    ...loggedHours.map((e) => ({
      ...e,
      message:
        e.extraWorkCaseTitle != null
          ? `${e.userName} loggede ekstra arbejde: ${e.extraWorkCaseTitle} (${e.projectName})`
          : `${e.userName} loggede timer på ${e.projectName}`,
    })),
    ...photos.map((e) => ({ ...e, message: `${e.userName} tilføjede et billede til ${e.projectName}` })),
    ...notes.map((e) => ({ ...e, message: `${e.userName} tilføjede en note til ${e.projectName}` })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const today = formatCopenhagenDayLabel(new Date());
  return merged.slice(0, limit).map((e, i) => ({
    id: `activity-${i}`,
    message: e.message,
    timeLabel: formatCopenhagenDayLabel(e.at) === today ? formatCopenhagenTime(e.at) : formatCopenhagenDayLabel(e.at),
    at: e.at,
  }));
}

export type ActiveProjectProgress = {
  id: number;
  name: string;
  address: string;
  taskCount: number;
  completedTaskCount: number;
  progressPct: number;
};

/**
 * Progress is the real completed/total task ratio from `tasks.status` — not
 * a fabricated percentage. Projects with no tasks yet show 0%.
 */
export async function getActiveProjectsWithProgress(session: AppSession): Promise<ActiveProjectProgress[]> {
  requireOwner(session);

  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      address: projects.address,
      taskCount: sql<number>`count(${tasks.id})`.mapWith(Number),
      completedTaskCount: sql<number>`count(${tasks.id}) filter (where ${tasks.status} = 'completed')`.mapWith(Number),
    })
    .from(projects)
    .leftJoin(tasks, eq(tasks.projectId, projects.id))
    .where(eq(projects.status, "active"))
    .groupBy(projects.id, projects.name, projects.address);

  return rows.map((r) => ({
    ...r,
    progressPct: r.taskCount > 0 ? Math.round((r.completedTaskCount / r.taskCount) * 100) : 0,
  }));
}
