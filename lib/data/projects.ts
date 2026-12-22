import { cache } from "react";
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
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
  extraWorkCases,
  extraWorkCaseTags,
} from "@/db/schema";
import { copenhagenDateString, copenhagenDateTimeToUTC, formatCopenhagenTime } from "@/lib/time";
import { addWeeks, addDays } from "@/lib/calendar-week";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

/** Postgres foreign_key_violation (23503). The driver wraps the raw pg error under `.cause`, so check both levels. */
function isForeignKeyViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  if ((err as { code?: unknown }).code === "23503") return true;
  const cause = (err as { cause?: unknown }).cause;
  return !!cause && typeof cause === "object" && (cause as { code?: unknown }).code === "23503";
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

export type HoursSplit = { productionMinutes: number; extraMinutes: number; totalMinutes: number };
export type PhaseHoursSummary = { id: number; name: string; address: string; status: string; targetMinutes: number | null } & HoursSplit;

export type HoursFilter = {
  employeeId?: number;
  from?: string; // Copenhagen date string, inclusive
  to?: string; // Copenhagen date string, inclusive
  workType?: "all" | "production" | "extra";
  extraWorkCaseId?: number;
};

/**
 * Own (not descendants') minutes for each of the given project ids, split by
 * bonusEligible - production (normal work) vs extra-work. An open entry
 * (endedAt null) counts up to now, same convention as getProjectHours.
 * `filters` narrows the underlying time_entries rows before summing - every
 * other hours function in this file goes through this one function so a
 * filter only has to be implemented once.
 */
async function getOwnHoursByProjectFiltered(
  projectIds: number[],
  filters: HoursFilter = {}
): Promise<Map<number, { productionMinutes: number; extraMinutes: number }>> {
  const byProject = new Map<number, { productionMinutes: number; extraMinutes: number }>();
  for (const id of projectIds) byProject.set(id, { productionMinutes: 0, extraMinutes: 0 });
  if (projectIds.length === 0) return byProject;

  const conditions = [eq(timeEntries.type, "work"), inArray(timeEntries.projectId, projectIds)];
  if (filters.employeeId != null) conditions.push(eq(timeEntries.userId, filters.employeeId));
  if (filters.from) conditions.push(gte(timeEntries.startedAt, copenhagenDateTimeToUTC(filters.from, "00:00")));
  if (filters.to) conditions.push(lt(timeEntries.startedAt, copenhagenDateTimeToUTC(addDays(filters.to, 1), "00:00")));
  if (filters.workType === "production") conditions.push(eq(timeEntries.bonusEligible, true));
  if (filters.workType === "extra") conditions.push(eq(timeEntries.bonusEligible, false));
  if (filters.extraWorkCaseId != null) conditions.push(eq(timeEntries.extraWorkCaseId, filters.extraWorkCaseId));

  const rows = await db
    .select({
      projectId: timeEntries.projectId,
      bonusEligible: timeEntries.bonusEligible,
      minutes: sql<number>`coalesce(sum(extract(epoch from (coalesce(${timeEntries.endedAt}, now()) - ${timeEntries.startedAt})) / 60), 0)`.mapWith(
        Number
      ),
    })
    .from(timeEntries)
    .where(and(...conditions))
    .groupBy(timeEntries.projectId, timeEntries.bonusEligible);

  for (const row of rows) {
    const entry = byProject.get(row.projectId)!;
    if (row.bonusEligible) entry.productionMinutes += row.minutes;
    else entry.extraMinutes += row.minutes;
  }
  return byProject;
}

async function getOwnHoursByProject(projectIds: number[]): Promise<Map<number, { productionMinutes: number; extraMinutes: number }>> {
  return getOwnHoursByProjectFiltered(projectIds);
}

function toHoursSplit(h: { productionMinutes: number; extraMinutes: number }): HoursSplit {
  return { ...h, totalMinutes: h.productionMinutes + h.extraMinutes };
}

/** projectId's own production/extra split (its own logged hours only, no descendants). */
export async function getProjectOwnHoursSplit(session: AppSession, projectId: number): Promise<HoursSplit & { targetMinutes: number | null }> {
  const project = await getProjectDetail(session, projectId);
  const byProject = await getOwnHoursByProject([projectId]);
  return { ...toHoursSplit(byProject.get(projectId)!), targetMinutes: project.targetMinutes };
}

/**
 * A target can be set on ANY node of the Project -> Etape -> Blok tree (see
 * projects.targetMinutes), but carpenters can only ever be assigned to a
 * schedulable (leaf) project - listSchedulableProjects excludes any project
 * that is itself a parent - so a target set on a Project or Etape would
 * always read "0 used" from getProjectOwnHoursSplit alone, even while its
 * child rows show real rolled-up hours right next to it. This is what the
 * time-target card actually needs: projectId's own hours PLUS every
 * descendant's, still bounded to the fixed two-level depth (no open-ended
 * recursion needed). targetMinutes itself is never rolled up - a target is a
 * budget set once at one level, not summed across levels.
 */
export async function getProjectTimeTargetSplit(session: AppSession, projectId: number): Promise<HoursSplit & { targetMinutes: number | null }> {
  const project = await getProjectDetail(session, projectId);
  const children = await db.select({ id: projects.id }).from(projects).where(eq(projects.parentProjectId, projectId));
  const childIds = children.map((c) => c.id);
  const grandchildren =
    childIds.length > 0 ? await db.select({ id: projects.id }).from(projects).where(inArray(projects.parentProjectId, childIds)) : [];
  const allIds = [projectId, ...childIds, ...grandchildren.map((g) => g.id)];

  const byProject = await getOwnHoursByProject(allIds);
  const merged = allIds.reduce(
    (acc, id) => {
      const h = byProject.get(id)!;
      return { productionMinutes: acc.productionMinutes + h.productionMinutes, extraMinutes: acc.extraMinutes + h.extraMinutes };
    },
    { productionMinutes: 0, extraMinutes: 0 }
  );
  return { ...toHoursSplit(merged), targetMinutes: project.targetMinutes };
}

/**
 * Etaper directly under projectId, each with a Blok's hours already merged
 * into its own (bounded one level down - Bloks can't have children of their
 * own, so this never needs to recurse further). This is what the project
 * detail page's "Etaper" (or "Blokke", depending on which level projectId is)
 * list renders.
 */
export async function getProjectPhaseSummaries(session: AppSession, projectId: number): Promise<PhaseHoursSummary[]> {
  await getProjectDetail(session, projectId);

  const phases = await db.select().from(projects).where(eq(projects.parentProjectId, projectId));
  if (phases.length === 0) return [];

  const phaseIds = phases.map((p) => p.id);
  const bloks = await db.select().from(projects).where(inArray(projects.parentProjectId, phaseIds));
  const hoursById = await getOwnHoursByProject([...phaseIds, ...bloks.map((b) => b.id)]);

  const blokIdsByPhase = new Map<number, number[]>();
  for (const b of bloks) {
    const list = blokIdsByPhase.get(b.parentProjectId!) ?? [];
    list.push(b.id);
    blokIdsByPhase.set(b.parentProjectId!, list);
  }

  return phases.map((phase) => {
    const own = hoursById.get(phase.id)!;
    const merged = (blokIdsByPhase.get(phase.id) ?? []).reduce(
      (acc, id) => {
        const h = hoursById.get(id)!;
        return { productionMinutes: acc.productionMinutes + h.productionMinutes, extraMinutes: acc.extraMinutes + h.extraMinutes };
      },
      { ...own }
    );
    return { id: phase.id, name: phase.name, address: phase.address, status: phase.status, targetMinutes: phase.targetMinutes, ...toHoursSplit(merged) };
  });
}

/** Bloks directly under one Etape, with their own hours (a Blok has no children of its own). */
export async function getBlokHoursSummaries(session: AppSession, etapeProjectId: number): Promise<PhaseHoursSummary[]> {
  await getProjectDetail(session, etapeProjectId);
  const bloks = await db.select().from(projects).where(eq(projects.parentProjectId, etapeProjectId));
  if (bloks.length === 0) return [];
  const hoursById = await getOwnHoursByProject(bloks.map((b) => b.id));
  return bloks.map((b) => ({
    id: b.id,
    name: b.name,
    address: b.address,
    status: b.status,
    targetMinutes: b.targetMinutes,
    ...toHoursSplit(hoursById.get(b.id)!),
  }));
}

export type HoursTreeNode = {
  id: number;
  name: string;
  address: string;
  status: string;
  depth: 0 | 1 | 2;
  targetMinutes: number | null;
  own: HoursSplit;
  rollup: HoursSplit;
  children: HoursTreeNode[];
};

function sumSplits(a: HoursSplit, b: HoursSplit): HoursSplit {
  return { productionMinutes: a.productionMinutes + b.productionMinutes, extraMinutes: a.extraMinutes + b.extraMinutes, totalMinutes: a.totalMinutes + b.totalMinutes };
}

/**
 * The full subtree rooted at projectId (itself plus every descendant, bounded
 * to the fixed two-level depth), each node carrying both its own hours and a
 * bottom-up rollup (own + every descendant's) - the single expandable view
 * the owner Timer tab renders. Every time_entries row lands in exactly one
 * node's `own` bucket and is added into each ancestor's `rollup` exactly
 * once, mirroring getProjectPhaseSummaries' existing merge so hours are never
 * double-counted.
 */
export async function getProjectHoursTree(session: AppSession, projectId: number, filters: HoursFilter = {}): Promise<HoursTreeNode> {
  const project = await getProjectDetail(session, projectId);
  const depth = await getProjectDepth(session, projectId);

  const children = depth < 2 ? await db.select().from(projects).where(eq(projects.parentProjectId, projectId)) : [];
  const childIds = children.map((c) => c.id);
  const grandchildren =
    depth === 0 && childIds.length > 0 ? await db.select().from(projects).where(inArray(projects.parentProjectId, childIds)) : [];

  const allIds = [projectId, ...childIds, ...grandchildren.map((g) => g.id)];
  const hoursById = await getOwnHoursByProjectFiltered(allIds, filters);

  const grandchildrenByParent = new Map<number, typeof grandchildren>();
  for (const g of grandchildren) {
    const list = grandchildrenByParent.get(g.parentProjectId!) ?? [];
    list.push(g);
    grandchildrenByParent.set(g.parentProjectId!, list);
  }

  const childNodes: HoursTreeNode[] = children.map((child) => {
    const grandkids: HoursTreeNode[] = (grandchildrenByParent.get(child.id) ?? []).map((g) => {
      const own = toHoursSplit(hoursById.get(g.id)!);
      return { id: g.id, name: g.name, address: g.address, status: g.status, depth: 2, targetMinutes: g.targetMinutes, own, rollup: own, children: [] };
    });
    const own = toHoursSplit(hoursById.get(child.id)!);
    const rollup = grandkids.reduce((acc, g) => sumSplits(acc, g.rollup), own);
    return { id: child.id, name: child.name, address: child.address, status: child.status, depth: (depth + 1) as 1 | 2, targetMinutes: child.targetMinutes, own, rollup, children: grandkids };
  });

  const ownRoot = toHoursSplit(hoursById.get(projectId)!);
  const rollupRoot = childNodes.reduce((acc, c) => sumSplits(acc, c.rollup), ownRoot);

  return { id: project.id, name: project.name, address: project.address, status: project.status, depth, targetMinutes: project.targetMinutes, own: ownRoot, rollup: rollupRoot, children: childNodes };
}

export type TimeEntryDetailRow = {
  id: number;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string | null;
  minutes: number;
  workType: "production" | "extra";
  extraWorkCaseId: number | null;
  extraWorkCaseTitle: string | null;
  approvalStatus: "pending" | "approved";
};

/** Flat per-employee/per-date rows for exactly one tree node (not rolled up), with arbitrary filters - what an expanded tree row drills down to. */
export async function getProjectHoursDetail(session: AppSession, projectId: number, filters: HoursFilter = {}): Promise<TimeEntryDetailRow[]> {
  await getProjectDetail(session, projectId);

  const conditions = [eq(timeEntries.projectId, projectId), eq(timeEntries.type, "work")];
  if (filters.employeeId != null) conditions.push(eq(timeEntries.userId, filters.employeeId));
  if (filters.from) conditions.push(gte(timeEntries.startedAt, copenhagenDateTimeToUTC(filters.from, "00:00")));
  if (filters.to) conditions.push(lt(timeEntries.startedAt, copenhagenDateTimeToUTC(addDays(filters.to, 1), "00:00")));
  if (filters.workType === "production") conditions.push(eq(timeEntries.bonusEligible, true));
  if (filters.workType === "extra") conditions.push(eq(timeEntries.bonusEligible, false));
  if (filters.extraWorkCaseId != null) conditions.push(eq(timeEntries.extraWorkCaseId, filters.extraWorkCaseId));

  const rows = await db
    .select({
      id: timeEntries.id,
      userId: timeEntries.userId,
      userName: users.name,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      bonusEligible: timeEntries.bonusEligible,
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
      approvalStatus: timeEntries.approvalStatus,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
    .where(and(...conditions))
    .orderBy(desc(timeEntries.startedAt));

  const now = new Date();
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    userName: row.userName,
    date: copenhagenDateString(row.startedAt),
    startTime: formatCopenhagenTime(row.startedAt),
    endTime: row.endedAt ? formatCopenhagenTime(row.endedAt) : null,
    minutes: ((row.endedAt ?? now).getTime() - row.startedAt.getTime()) / 60000,
    workType: row.bonusEligible ? ("production" as const) : ("extra" as const),
    extraWorkCaseId: row.extraWorkCaseId,
    extraWorkCaseTitle: row.extraWorkCaseTitle,
    approvalStatus: row.approvalStatus,
  }));
}

type BreadcrumbNode = { id: number; name: string; parentProjectId: number | null };

async function getAllProjectBreadcrumbNodes(): Promise<Map<number, BreadcrumbNode>> {
  const rows = await db.select({ id: projects.id, name: projects.name, parentProjectId: projects.parentProjectId }).from(projects);
  return new Map(rows.map((r) => [r.id, r]));
}

/** Root-to-node name path, e.g. "Søndervænget › Etape 2 › Hus 3". Bounded to the fixed two-level depth. */
function breadcrumbFor(id: number, byId: Map<number, BreadcrumbNode>): string {
  const names: string[] = [];
  let current: BreadcrumbNode | undefined = byId.get(id);
  while (current) {
    names.unshift(current.name);
    current = current.parentProjectId != null ? byId.get(current.parentProjectId) : undefined;
  }
  return names.join(" › ");
}

function depthOfNode(id: number, byId: Map<number, BreadcrumbNode>): 0 | 1 | 2 {
  let current = byId.get(id);
  let hops = 0;
  while (current?.parentProjectId != null) {
    hops++;
    current = byId.get(current.parentProjectId);
  }
  return hops as 0 | 1 | 2;
}

export type HistoricalComparisonRow = {
  projectId: number;
  projectName: string;
  parentProjectId: number | null;
  breadcrumb: string;
  status: string;
  targetMinutes: number | null;
} & HoursSplit;

/**
 * Raw actual hours for exactly the requested nodes, side by side - never
 * rolled up (the owner picks the exact nodes to compare, so there is no
 * ancestor/descendant relationship to accidentally double-count). Does not
 * recommend a future budget - actuals only, per spec.
 */
export async function getHistoricalHoursComparison(
  session: AppSession,
  projectIds: number[],
  filters: Pick<HoursFilter, "workType" | "from" | "to"> = {}
): Promise<HistoricalComparisonRow[]> {
  requireOwner(session);
  if (projectIds.length === 0) return [];

  const byId = await getAllProjectBreadcrumbNodes();
  const rows = await db.select().from(projects).where(inArray(projects.id, projectIds));
  const hoursById = await getOwnHoursByProjectFiltered(projectIds, filters);

  return rows.map((row) => ({
    projectId: row.id,
    projectName: row.name,
    parentProjectId: row.parentProjectId,
    breadcrumb: breadcrumbFor(row.id, byId),
    status: row.status,
    targetMinutes: row.targetMinutes,
    ...toHoursSplit(hoursById.get(row.id)!),
  }));
}

/** Every project-tree node, breadcrumb-labeled, for the Compare page's node picker. */
export async function listAllProjectNodesForComparison(session: AppSession): Promise<{ id: number; breadcrumb: string; depth: 0 | 1 | 2 }[]> {
  requireOwner(session);
  const byId = await getAllProjectBreadcrumbNodes();
  return [...byId.values()].map((n) => ({ id: n.id, breadcrumb: breadcrumbFor(n.id, byId), depth: depthOfNode(n.id, byId) }));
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
  // weekStart is a Copenhagen-local calendar date - resolving the query
  // window via copenhagenDateTimeToUTC (rather than treating the string as
  // UTC midnight) keeps entries near the week boundary attributed to the
  // correct Copenhagen day, matching the convention in lib/time.ts.
  const weekStartUTC = copenhagenDateTimeToUTC(weekStart, "00:00");
  const weekEndUTC = copenhagenDateTimeToUTC(addWeeks(weekStart, 1), "00:00");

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
      .innerJoin(users, eq(projectAssignments.userId, users.id))
      .where(isNull(projectAssignments.removedAt)),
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
          gte(timeEntries.startedAt, weekStartUTC),
          lt(timeEntries.startedAt, weekEndUTC)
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

  function mergeInto(base: ProjectPhaseRow, child: ProjectPhaseRow): ProjectPhaseRow {
    return {
      ...base,
      team: mergeTeam(base.team, child.team),
      taskCount: base.taskCount + child.taskCount,
      completedTaskCount: base.completedTaskCount + child.completedTaskCount,
      weekMinutes: base.weekMinutes + child.weekMinutes,
      lastActivityAt:
        child.lastActivityAt && (!base.lastActivityAt || child.lastActivityAt > base.lastActivityAt)
          ? child.lastActivityAt
          : base.lastActivityAt,
      overdue: base.overdue || child.overdue,
    };
  }

  // Depth is capped at Project -> Etape -> Blok (enforced in createProject),
  // so merging one explicit level down twice - a Blok's own row into its
  // Etape, then that merged Etape into its top-level project - reaches every
  // descendant without open-ended recursion. Without this, hours logged at
  // the Blok level would silently vanish from the project's rollup.
  function withOwnChildrenMerged(id: number): ProjectPhaseRow {
    const childIds = childIdsByParent.get(id) ?? [];
    return childIds.reduce((acc, childId) => mergeInto(acc, rowById.get(childId)!), rowById.get(id)!);
  }

  return baseRows
    .filter((r) => r.parentProjectId == null)
    .map((r) => {
      const phases = (childIdsByParent.get(r.id) ?? []).map((id) => withOwnChildrenMerged(id));
      const merged = phases.reduce((acc, p) => mergeInto(acc, p), rowById.get(r.id)!);
      return { ...rowById.get(r.id)!, ...merged, phases };
    });
}

/** 0 = top-level project, 1 = Etape, 2 = Blok. Bounded to at most two hops. */
/**
 * The whole project tree's id/parentProjectId pairs in one round trip -
 * everything downstream of this (ancestor/descendant walks for
 * authorization, depth checks) then runs purely in memory instead of one
 * sequential DB call per hop. Cached per request (React's cache(), not a
 * persistent cache) so the many lib/data functions that each independently
 * resolve the tree for the same project within a single page render all
 * share one fetch rather than repeating it. Small firm, small table - same
 * "fetch once, walk in memory" justification already used in
 * lib/data/extra-work.ts's getAllProjectNodes.
 */
const getAllProjectTreeNodes = cache(async (): Promise<Map<number, { id: number; parentProjectId: number | null }>> => {
  const rows = await db.select({ id: projects.id, parentProjectId: projects.parentProjectId }).from(projects);
  return new Map(rows.map((r) => [r.id, r]));
});

export async function getProjectDepth(session: AppSession, projectId: number): Promise<0 | 1 | 2> {
  const project = await getProjectDetail(session, projectId);
  if (project.parentProjectId == null) return 0;
  // Already authorized to see projectId above, and the ancestor-visibility
  // rule means that extends to its parent too - re-deriving authorization
  // for the parent via a second getProjectDetail call (itself an expensive,
  // multi-query tree-walk for a non-owner session) was pure waste for a
  // value as simple as "does the parent have a parent".
  const byId = await getAllProjectTreeNodes();
  const parent = byId.get(project.parentProjectId);
  return parent?.parentProjectId == null ? 1 : 2;
}

/**
 * projectId itself, plus every node a carpenter assignment there should also
 * grant visibility into: ancestors (so being assigned to a Blok lets you see
 * its Etape and top-level Project - real scheduling only ever assigns at the
 * leaf, per listSchedulableProjects) and descendants (so a Project or Etape
 * assignment, however it arose, sees its own Etaper/Blokke). Bounded to two
 * hops each way - the tree itself is capped at Project -> Etape -> Blok, so
 * this never needs open-ended recursion.
 */
async function projectAndRelatedIds(projectId: number): Promise<number[]> {
  const byId = await getAllProjectTreeNodes();
  const project = byId.get(projectId);
  if (!project) return [projectId];

  const ids = new Set<number>([projectId]);

  let current = project;
  for (let hop = 0; hop < 2 && current.parentProjectId != null; hop++) {
    const parentId = current.parentProjectId;
    ids.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) break;
    current = parent;
  }

  const childIds: number[] = [];
  for (const node of byId.values()) {
    if (node.parentProjectId === projectId) {
      ids.add(node.id);
      childIds.push(node.id);
    }
  }
  if (childIds.length > 0) {
    for (const node of byId.values()) {
      if (node.parentProjectId != null && childIds.includes(node.parentProjectId)) {
        ids.add(node.id);
      }
    }
  }

  return [...ids];
}

/**
 * Every project-scoped lib/data function re-checks authorization itself by
 * calling getProjectDetail (see CLAUDE.md's "Owner-or-assigned-carpenter"
 * shape) - on a single page render that's commonly 3-7 sibling functions,
 * each repeating the same assignment-tree-walk and project-row lookup as
 * fresh DB round trips. cache() memoizes that per request so the real
 * authorization check still runs, just once per (user, role, project)
 * triple instead of once per caller. Keyed on primitives, not the session
 * object itself: requireSession() returns a new object on every call, so a
 * cache keyed on session identity would never hit.
 */
const getProjectDetailForUser = cache(async (userId: number, role: "owner" | "carpenter", projectId: number) => {
  if (role !== "owner") {
    const candidateIds = await projectAndRelatedIds(projectId);
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(inArray(projectAssignments.projectId, candidateIds), eq(projectAssignments.userId, userId)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw new Error("Project not found");
  return project;
});

export async function getProjectDetail(session: AppSession, projectId: number) {
  return getProjectDetailForUser(session.user.id, session.user.role, projectId);
}

export async function createProject(
  session: AppSession,
  data: {
    name: string;
    address?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    parentProjectId?: number;
  }
) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }

  let address = data.address?.trim() ? data.address : undefined;

  if (data.parentProjectId != null) {
    const [parent] = await db
      .select({ address: projects.address, parentProjectId: projects.parentProjectId })
      .from(projects)
      .where(eq(projects.id, data.parentProjectId))
      .limit(1);
    if (!parent) throw new Error("Overordnet projekt findes ikke");

    // Depth is exactly two levels below a top-level project: Project (depth 0,
    // parentProjectId null) -> Etape (depth 1) -> Blok (depth 2). parent at
    // depth 1 has its own parentProjectId set but that grandparent is a
    // depth-0 project (parentProjectId null) - allowed. parent at depth 2
    // (a Blok) has a grandparent that is itself depth 1, i.e. its
    // parentProjectId is also set - refused, so the tree never grows a
    // third level.
    if (parent.parentProjectId != null) {
      const [grandparent] = await db
        .select({ parentProjectId: projects.parentProjectId })
        .from(projects)
        .where(eq(projects.id, parent.parentProjectId))
        .limit(1);
      if (grandparent?.parentProjectId != null) {
        throw new Error("Kan ikke oprette endnu et niveau under en blok");
      }
    }

    // A sub-level project (Etape or Blok) usually shares its parent's
    // address - only ask the owner for one when it actually differs.
    if (!address) address = parent.address;
  }

  if (!address) throw new Error("Adresse er påkrævet");

  const [project] = await db
    .insert(projects)
    .values({
      name: data.name,
      address,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
      parentProjectId: data.parentProjectId,
    })
    .returning();

  // Default team: a top-level project starts with every active carpenter; an
  // Etape/Blok inherits its immediate parent's current team exactly (not a
  // fresh "all active" computation), so creating a sub-level never silently
  // re-widens a team the owner had deliberately narrowed on the parent.
  const defaultAssigneeIds =
    data.parentProjectId == null ? await listActiveCarpenterIds() : await getActiveAssigneeIds(data.parentProjectId);
  if (defaultAssigneeIds.length > 0) {
    try {
      // One fast round trip in the common case, to keep the window between
      // the read above and this write as short as possible.
      await db.insert(projectAssignments).values(defaultAssigneeIds.map((userId) => ({ projectId: project.id, userId })));
    } catch (err) {
      if (!isForeignKeyViolation(err)) throw err;
      // A listed id raced with that user being deleted between the read
      // above and this insert (there is no employee-delete feature in the
      // app itself, so this is only reachable at all in tests, which do
      // hard-delete throwaway users). Fall back to inserting one at a time
      // so that one vanished id doesn't take the rest of a legitimate team
      // down with it.
      for (const userId of defaultAssigneeIds) {
        try {
          await db.insert(projectAssignments).values({ projectId: project.id, userId });
        } catch (err2) {
          if (!isForeignKeyViolation(err2)) throw err2;
        }
      }
    }
  }

  return project;
}

/**
 * A carpenter never logs time directly on an Etape that has its own Bloks -
 * only on a leaf (a Blok, or a plain top-level project with no children).
 * Time belongs on the specific piece of work, and an Etape with Bloks is
 * just the grouping node above them.
 */
export async function listMyProjects(session: AppSession) {
  const assigned = await db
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
    .where(and(eq(projectAssignments.userId, session.user.id), isNull(projectAssignments.removedAt)));

  if (assigned.length === 0) return assigned;

  const parentIds = await db
    .selectDistinct({ parentProjectId: projects.parentProjectId })
    .from(projects)
    .where(
      and(
        isNotNull(projects.parentProjectId),
        inArray(
          projects.parentProjectId,
          assigned.map((p) => p.id)
        )
      )
    );
  const parentsWithChildren = new Set(parentIds.map((p) => p.parentProjectId));

  return assigned.filter((p) => !parentsWithChildren.has(p.id));
}

/** Currently-assigned team only (excludes soft-removed rows) - what Overblik's team list/stat card shows. */
export async function getProjectAssignees(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({ id: users.id, name: users.name })
    .from(projectAssignments)
    .innerJoin(users, eq(projectAssignments.userId, users.id))
    .where(and(eq(projectAssignments.projectId, projectId), isNull(projectAssignments.removedAt)));
}

/**
 * Scheduling a carpenter on a project (Kalender's "Ny vagt") is still the
 * implicit side-effect path - called from lib/data/schedule.ts so a newly
 * scheduled carpenter isn't locked out of the job they were just booked onto.
 * If a row already exists for this (project, user) pair - active OR
 * soft-removed - it is left exactly as-is: this must never silently
 * resurrect a carpenter the owner deliberately removed via the
 * team-management UI. assignEmployeeToProject below is the only function
 * that clears removedAt, and it is only ever called from that explicit UI.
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

/** Owner-only, explicit: inserts if no row exists, or clears removedAt if one does. The only path that resurrects a soft-removed assignment. */
export async function assignEmployeeToProject(session: AppSession, projectId: number, userId: number): Promise<void> {
  requireOwner(session);
  const [existing] = await db
    .select({ id: projectAssignments.id })
    .from(projectAssignments)
    .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, userId)))
    .limit(1);
  if (existing) {
    await db.update(projectAssignments).set({ removedAt: null }).where(eq(projectAssignments.id, existing.id));
    return;
  }
  await db.insert(projectAssignments).values({ projectId, userId });
}

/** Owner-only: soft-removes the assignment going forward. Never deletes the row - past access to this project's history and any already-logged time entries are untouched. */
export async function removeProjectAssignment(session: AppSession, projectId: number, userId: number): Promise<void> {
  requireOwner(session);
  await db
    .update(projectAssignments)
    .set({ removedAt: new Date() })
    .where(
      and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, userId), isNull(projectAssignments.removedAt))
    );
}

export async function bulkAssignEmployeesToProject(session: AppSession, projectId: number, userIds: number[]): Promise<void> {
  requireOwner(session);
  for (const userId of userIds) {
    await assignEmployeeToProject(session, projectId, userId);
  }
}

export async function replaceProjectAssignment(session: AppSession, projectId: number, fromUserId: number, toUserId: number): Promise<void> {
  requireOwner(session);
  await removeProjectAssignment(session, projectId, fromUserId);
  await assignEmployeeToProject(session, projectId, toUserId);
}

/** Every soft-removed (projectId, userId) pair, company-wide - lets the Kalender shift dialog warn the owner that scheduling this carpenter won't restore their logging access, without a per-keystroke round trip. */
export async function listRemovedAssignments(session: AppSession): Promise<{ projectId: number; userId: number }[]> {
  requireOwner(session);
  return db
    .select({ projectId: projectAssignments.projectId, userId: projectAssignments.userId })
    .from(projectAssignments)
    .where(isNotNull(projectAssignments.removedAt));
}

export type ProjectAssigneeRow = { id: number; name: string; avatarUrl: string | null; removedAt: Date | null };

/** Includes soft-removed rows too (so the owner can see and re-add a past team member) - the team-management panel's data source, distinct from getProjectAssignees (currently-assigned only). */
export async function listProjectAssigneesForManagement(session: AppSession, projectId: number): Promise<ProjectAssigneeRow[]> {
  requireOwner(session);
  return db
    .select({ id: users.id, name: users.name, avatarUrl: users.avatarUrl, removedAt: projectAssignments.removedAt })
    .from(projectAssignments)
    .innerJoin(users, eq(projectAssignments.userId, users.id))
    .where(eq(projectAssignments.projectId, projectId));
}

async function listActiveCarpenterIds(): Promise<number[]> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "carpenter"), isNull(users.archivedAt)));
  return rows.map((r) => r.id);
}

/** Non-archived, currently-assigned carpenters on parentProjectId - what a new Etape/Blok inherits, so it never silently re-widens a team the owner deliberately narrowed. */
async function getActiveAssigneeIds(parentProjectId: number): Promise<number[]> {
  const rows = await db
    .select({ userId: projectAssignments.userId })
    .from(projectAssignments)
    .innerJoin(users, eq(projectAssignments.userId, users.id))
    .where(and(eq(projectAssignments.projectId, parentProjectId), isNull(projectAssignments.removedAt), isNull(users.archivedAt)));
  return rows.map((r) => r.userId);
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

export async function updateProjectTarget(session: AppSession, projectId: number, targetMinutes: number | null) {
  requireOwner(session);
  const [updated] = await db.update(projects).set({ targetMinutes }).where(eq(projects.id, projectId)).returning();
  if (!updated) throw new Error("Project not found");
  return updated;
}

export async function updateProject(
  session: AppSession,
  projectId: number,
  data: {
    name: string;
    address: string;
    description?: string;
    startDate?: string;
    endDate?: string;
  }
) {
  requireOwner(session);

  if (!data.address.trim()) throw new Error("Adresse er påkrævet");

  const [updated] = await db
    .update(projects)
    .set({
      name: data.name,
      address: data.address,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
    })
    .where(eq(projects.id, projectId))
    .returning();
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
    throw new Error("Projektet har underliggende blokke - slet dem først");
  }

  await db.delete(projectAssignments).where(eq(projectAssignments.projectId, projectId));
  await db.delete(scheduleEntries).where(eq(scheduleEntries.projectId, projectId));
  await db.delete(timeEntries).where(eq(timeEntries.projectId, projectId));
  await db.delete(tasks).where(eq(tasks.projectId, projectId));
  await db.delete(projectPhotos).where(eq(projectPhotos.projectId, projectId));
  await db.delete(projectDocuments).where(eq(projectDocuments.projectId, projectId));
  await db.delete(projectNotes).where(eq(projectNotes.projectId, projectId));
  // Only the secondary tag link - an extra-work case's own primary project
  // (extraWorkCases.projectId) referencing the project being deleted is a
  // separate, pre-existing gap this function already had before tags
  // existed, left alone here.
  await db.delete(extraWorkCaseTags).where(eq(extraWorkCaseTags.projectId, projectId));

  const [deleted] = await db.delete(projects).where(eq(projects.id, projectId)).returning({ id: projects.id });
  if (!deleted) throw new Error("Project not found");
}
