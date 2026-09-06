import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  projects,
  projectAssignments,
  users,
  tasks,
  timeEntries,
  projectPhotos,
  projectDocuments,
  projectNotes,
  scheduleEntries,
} from "@/db/schema";
import { copenhagenDateString } from "@/lib/time";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function listProjects(session: AppSession) {
  requireOwner(session);
  return db.select().from(projects);
}

/**
 * Projects that can actually be scheduled: a plain project, or a phase (has
 * a parent). A project that is itself the parent of one or more phases is
 * excluded — it has no single real address of its own to send a carpenter
 * to, so the Kalender project picker shouldn't offer it.
 */
export async function listSchedulableProjects(session: AppSession) {
  requireOwner(session);
  const all = await db.select().from(projects);
  const parentIds = new Set(all.filter((p) => p.parentProjectId != null).map((p) => p.parentProjectId!));
  return all.filter((p) => !parentIds.has(p.id));
}

export async function getProjectPhases(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(projects).where(eq(projects.parentProjectId, projectId));
}

export type ProjectPhaseRow = {
  id: number;
  name: string;
  address: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  team: { id: number; name: string }[];
  taskCount: number;
  completedTaskCount: number;
  weekMinutes: number;
  lastActivityAt: Date | null;
  overdue: boolean;
};

export type ProjectOverviewRow = ProjectPhaseRow & { phases: ProjectPhaseRow[] };

function mergeTeam(a: { id: number; name: string }[], b: { id: number; name: string }[]) {
  const byId = new Map(a.map((m) => [m.id, m]));
  for (const m of b) byId.set(m.id, m);
  return [...byId.values()];
}

/**
 * One row per TOP-LEVEL project (no parent) with the data the Projekter
 * overview needs: real task completion, real team, real hours logged this
 * week, and the most recent timestamped event (photo/document/note/clock-in)
 * as "last activity". A project's phases are rolled into its own totals
 * (team is the union, hours/tasks are summed, overdue is true if the project
 * OR any phase is overdue) and also returned individually under `phases` so
 * the UI can show the breakdown. `overdue` is derived, not stored: end date
 * passed but status isn't "completed" yet.
 */
export async function getProjectsOverview(session: AppSession, weekStart: string): Promise<ProjectOverviewRow[]> {
  requireOwner(session);
  const weekEnd = new Date(weekStart + "T00:00:00Z");
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7);
  const weekEndStr = weekEnd.toISOString().slice(0, 10);

  const [baseRows, teamRows, hourRows, photoRows, docRows, noteRows] = await Promise.all([
    db
      .select({
        id: projects.id,
        name: projects.name,
        address: projects.address,
        status: projects.status,
        startDate: projects.startDate,
        endDate: projects.endDate,
        parentProjectId: projects.parentProjectId,
        taskCount: sql<number>`count(${tasks.id})`.mapWith(Number),
        completedTaskCount: sql<number>`count(${tasks.id}) filter (where ${tasks.status} = 'completed')`.mapWith(Number),
      })
      .from(projects)
      .leftJoin(tasks, eq(tasks.projectId, projects.id))
      .groupBy(projects.id, projects.name, projects.address, projects.status, projects.startDate, projects.endDate, projects.parentProjectId),
    db
      .select({ projectId: projectAssignments.projectId, id: users.id, name: users.name })
      .from(projectAssignments)
      .innerJoin(users, eq(projectAssignments.userId, users.id)),
    db
      .select({
        projectId: timeEntries.projectId,
        minutes: sql<number>`coalesce(sum(extract(epoch from (${timeEntries.endedAt} - ${timeEntries.startedAt})) / 60), 0)`.mapWith(
          Number
        ),
      })
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.type, "work"),
          gte(timeEntries.startedAt, new Date(weekStart + "T00:00:00Z")),
          lt(timeEntries.startedAt, new Date(weekEndStr + "T00:00:00Z"))
        )
      )
      .groupBy(timeEntries.projectId),
    db
      .select({ projectId: projectPhotos.projectId, at: sql<string | null>`max(${projectPhotos.createdAt})`.mapWith((v) => v) })
      .from(projectPhotos)
      .groupBy(projectPhotos.projectId),
    db
      .select({ projectId: projectDocuments.projectId, at: sql<string | null>`max(${projectDocuments.createdAt})`.mapWith((v) => v) })
      .from(projectDocuments)
      .groupBy(projectDocuments.projectId),
    db
      .select({ projectId: projectNotes.projectId, at: sql<string | null>`max(${projectNotes.createdAt})`.mapWith((v) => v) })
      .from(projectNotes)
      .groupBy(projectNotes.projectId),
  ]);

  const teamByProject = new Map<number, { id: number; name: string }[]>();
  for (const row of teamRows) {
    const list = teamByProject.get(row.projectId) ?? [];
    list.push({ id: row.id, name: row.name });
    teamByProject.set(row.projectId, list);
  }

  const minutesByProject = new Map(hourRows.map((r) => [r.projectId, r.minutes]));

  const lastActivityByProject = new Map<number, Date>();
  for (const rows of [photoRows, docRows, noteRows]) {
    for (const row of rows) {
      if (!row.at) continue;
      // The postgres driver returns raw `max(timestamp)` aggregates as ISO
      // strings, not parsed Date instances (unlike a plain column select) —
      // parse explicitly or every consumer downstream sees an invalid Date.
      const at = new Date(row.at);
      const current = lastActivityByProject.get(row.projectId);
      if (!current || at > current) lastActivityByProject.set(row.projectId, at);
    }
  }

  const today = copenhagenDateString(new Date());

  const rowById = new Map<number, ProjectPhaseRow>();
  for (const r of baseRows) {
    rowById.set(r.id, {
      id: r.id,
      name: r.name,
      address: r.address,
      status: r.status,
      startDate: r.startDate,
      endDate: r.endDate,
      team: teamByProject.get(r.id) ?? [],
      taskCount: r.taskCount,
      completedTaskCount: r.completedTaskCount,
      weekMinutes: minutesByProject.get(r.id) ?? 0,
      lastActivityAt: lastActivityByProject.get(r.id) ?? null,
      overdue: r.status !== "completed" && !!r.endDate && r.endDate < today,
    });
  }

  const childIdsByParent = new Map<number, number[]>();
  for (const r of baseRows) {
    if (r.parentProjectId == null) continue;
    const list = childIdsByParent.get(r.parentProjectId) ?? [];
    list.push(r.id);
    childIdsByParent.set(r.parentProjectId, list);
  }

  return baseRows
    .filter((r) => r.parentProjectId == null)
    .map((r) => {
      const own = rowById.get(r.id)!;
      const phases = (childIdsByParent.get(r.id) ?? []).map((id) => rowById.get(id)!);

      const merged = phases.reduce(
        (acc, p) => ({
          team: mergeTeam(acc.team, p.team),
          taskCount: acc.taskCount + p.taskCount,
          completedTaskCount: acc.completedTaskCount + p.completedTaskCount,
          weekMinutes: acc.weekMinutes + p.weekMinutes,
          lastActivityAt: p.lastActivityAt && (!acc.lastActivityAt || p.lastActivityAt > acc.lastActivityAt) ? p.lastActivityAt : acc.lastActivityAt,
          overdue: acc.overdue || p.overdue,
        }),
        {
          team: own.team,
          taskCount: own.taskCount,
          completedTaskCount: own.completedTaskCount,
          weekMinutes: own.weekMinutes,
          lastActivityAt: own.lastActivityAt,
          overdue: own.overdue,
        }
      );

      return { ...own, ...merged, phases };
    });
}

export async function getProjectDetail(session: AppSession, projectId: number) {
  if (session.user.role !== "owner") {
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, session.user.id)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw new Error("Project not found");
  return project;
}

export async function createProject(
  session: AppSession,
  data: {
    name: string;
    address: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    parentProjectId?: number;
  }
) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }

  if (data.parentProjectId != null) {
    const [parent] = await db
      .select({ parentProjectId: projects.parentProjectId })
      .from(projects)
      .where(eq(projects.id, data.parentProjectId))
      .limit(1);
    if (!parent) throw new Error("Overordnet projekt findes ikke");
    if (parent.parentProjectId != null) throw new Error("Kan ikke oprette en fase under en fase");
  }

  const [project] = await db
    .insert(projects)
    .values({
      name: data.name,
      address: data.address,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
      parentProjectId: data.parentProjectId,
    })
    .returning();
  return project;
}

export async function listMyProjects(session: AppSession) {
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
    .where(eq(projectAssignments.userId, session.user.id));
}

export async function getProjectAssignees(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({ id: users.id, name: users.name })
    .from(projectAssignments)
    .innerJoin(users, eq(projectAssignments.userId, users.id))
    .where(eq(projectAssignments.projectId, projectId));
}

/**
 * Scheduling a carpenter on a project (Kalender's "Ny vagt") is this app's
 * only assignment workflow - there is no separate team-management UI. Called
 * from lib/data/schedule.ts so a newly scheduled carpenter isn't locked out
 * of the job they were just booked onto: getProjectDetail, listMyProjects
 * and clockIn all gate on this exact table.
 */
export async function ensureProjectAssignment(session: AppSession, projectId: number, userId: number) {
  requireOwner(session);
  const [existing] = await db
    .select({ id: projectAssignments.id })
    .from(projectAssignments)
    .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, userId)))
    .limit(1);
  if (existing) return;
  await db.insert(projectAssignments).values({ projectId, userId });
}

export type ProjectActivityItem =
  | { kind: "created"; createdAt: Date }
  | { kind: "photo"; id: number; actorName: string; createdAt: Date }
  | { kind: "document"; id: number; actorName: string; filename: string; createdAt: Date }
  | { kind: "note"; id: number; actorName: string; createdAt: Date };

/**
 * Recent real events for one project, merged from the tables that actually
 * timestamp+attribute an action (photos, documents, notes) plus the
 * project's own creation. Tasks are deliberately excluded - the `tasks`
 * table has no createdAt/updatedAt column, so there's no real timestamp to
 * sort a task event by.
 */
export async function getProjectActivity(session: AppSession, projectId: number, limit = 6): Promise<ProjectActivityItem[]> {
  const project = await getProjectDetail(session, projectId);

  const [photoRows, docRows, noteRows] = await Promise.all([
    db
      .select({ id: projectPhotos.id, createdAt: projectPhotos.createdAt, actorName: users.name })
      .from(projectPhotos)
      .innerJoin(users, eq(projectPhotos.userId, users.id))
      .where(eq(projectPhotos.projectId, projectId))
      .orderBy(desc(projectPhotos.createdAt))
      .limit(limit),
    db
      .select({ id: projectDocuments.id, createdAt: projectDocuments.createdAt, actorName: users.name, filename: projectDocuments.filename })
      .from(projectDocuments)
      .innerJoin(users, eq(projectDocuments.uploadedBy, users.id))
      .where(eq(projectDocuments.projectId, projectId))
      .orderBy(desc(projectDocuments.createdAt))
      .limit(limit),
    db
      .select({ id: projectNotes.id, createdAt: projectNotes.createdAt, actorName: users.name })
      .from(projectNotes)
      .innerJoin(users, eq(projectNotes.userId, users.id))
      .where(eq(projectNotes.projectId, projectId))
      .orderBy(desc(projectNotes.createdAt))
      .limit(limit),
  ]);

  const items: ProjectActivityItem[] = [
    { kind: "created", createdAt: project.createdAt },
    ...photoRows.map((r) => ({ kind: "photo" as const, id: r.id, actorName: r.actorName, createdAt: r.createdAt })),
    ...docRows.map((r) => ({ kind: "document" as const, id: r.id, actorName: r.actorName, filename: r.filename, createdAt: r.createdAt })),
    ...noteRows.map((r) => ({ kind: "note" as const, id: r.id, actorName: r.actorName, createdAt: r.createdAt })),
  ];

  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
}

export async function updateProjectStatus(
  session: AppSession,
  projectId: number,
  status: "planned" | "active" | "completed"
) {
  requireOwner(session);
  const [updated] = await db.update(projects).set({ status }).where(eq(projects.id, projectId)).returning();
  if (!updated) throw new Error("Project not found");
  return updated;
}

/**
 * Hard delete. Most project-scoped tables lack onDelete: cascade (schedule_activity,
 * time_entry_activity and material_requests are the exceptions), so their rows are
 * cleared explicitly before the project row itself - in any order, since none of
 * them reference each other. A project with phases (other projects pointing at it
 * via parentProjectId) is refused rather than silently cascading into deleting them.
 */
export async function deleteProject(session: AppSession, projectId: number) {
  requireOwner(session);

  const [childPhase] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.parentProjectId, projectId))
    .limit(1);
  if (childPhase) {
    throw new Error("Projektet har underliggende faser - slet dem først");
  }

  await db.delete(projectAssignments).where(eq(projectAssignments.projectId, projectId));
  await db.delete(scheduleEntries).where(eq(scheduleEntries.projectId, projectId));
  await db.delete(timeEntries).where(eq(timeEntries.projectId, projectId));
  await db.delete(tasks).where(eq(tasks.projectId, projectId));
  await db.delete(projectPhotos).where(eq(projectPhotos.projectId, projectId));
  await db.delete(projectDocuments).where(eq(projectDocuments.projectId, projectId));
  await db.delete(projectNotes).where(eq(projectNotes.projectId, projectId));

  const [deleted] = await db.delete(projects).where(eq(projects.id, projectId)).returning({ id: projects.id });
  if (!deleted) throw new Error("Project not found");
}
