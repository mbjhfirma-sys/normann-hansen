import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { extraWorkCases, extraWorkCaseTags, projects, projectAssignments, timeEntries, users } from "@/db/schema";
import { getProjectDetail } from "./projects";
import type { AppSession } from "./session";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

type ProjectNode = { id: number; parentProjectId: number | null };

/**
 * The whole project list in one round trip - this app's scale (a small
 * carpentry firm's project list) makes an in-memory walk cheaper and far
 * fewer network round trips than resolving tree relationships one row at a
 * time (matches the same approach listSchedulableProjects already uses).
 */
async function getAllProjectNodes(): Promise<Map<number, ProjectNode>> {
  const rows = await db.select({ id: projects.id, parentProjectId: projects.parentProjectId }).from(projects);
  return new Map(rows.map((r) => [r.id, r]));
}

/**
 * The top-level ancestor of any project-tree node. Depth is capped at
 * Project -> Etape -> Blok (enforced in createProject), so this loop runs at
 * most twice.
 */
function rootOf(projectId: number, byId: Map<number, ProjectNode>): number {
  let current = byId.get(projectId);
  let id = projectId;
  while (current?.parentProjectId != null) {
    id = current.parentProjectId;
    current = byId.get(id);
  }
  return id;
}

/** Every id in the same project tree as `rootId`: the root, its Etaper, and their Bloks. */
function treeIdsOf(rootId: number, byId: Map<number, ProjectNode>): number[] {
  const ids = [rootId];
  for (const node of byId.values()) {
    if (node.parentProjectId === rootId) ids.push(node.id);
  }
  const etapeIds = new Set(ids.slice(1));
  for (const node of byId.values()) {
    if (node.parentProjectId != null && etapeIds.has(node.parentProjectId)) ids.push(node.id);
  }
  return ids;
}

/**
 * Whether userId may log time against a case attached to caseProjectId - true
 * when they're assigned anywhere in that case's project tree (its top-level
 * project, one of its Etaper, or one of its Bloks), not only the exact node
 * the case itself points at. A carpenter assigned to a Blok should still be
 * able to log against an extra-work case the owner created on the umbrella
 * project, for example.
 */
export async function canLogExtraWork(userId: number, caseProjectId: number): Promise<boolean> {
  const byId = await getAllProjectNodes();
  const treeIds = treeIdsOf(rootOf(caseProjectId, byId), byId);
  const [assignment] = await db
    .select({ id: projectAssignments.id })
    .from(projectAssignments)
    .where(
      and(eq(projectAssignments.userId, userId), inArray(projectAssignments.projectId, treeIds), isNull(projectAssignments.removedAt))
    )
    .limit(1);
  return !!assignment;
}

export async function getExtraWorkCaseById(caseId: number) {
  const [row] = await db.select().from(extraWorkCases).where(eq(extraWorkCases.id, caseId)).limit(1);
  return row ?? null;
}

/** Secondary tag ids: distinct, and never the primary (that would be redundant). Order preserved. */
function dedupeTagProjectIds(primaryProjectId: number, tagProjectIds: number[] | undefined): number[] {
  if (!tagProjectIds || tagProjectIds.length === 0) return [];
  const seen = new Set<number>();
  const result: number[] = [];
  for (const id of tagProjectIds) {
    if (id === primaryProjectId || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

export async function createExtraWorkCase(
  session: AppSession,
  data: { projectId: number; title: string; description?: string; tagProjectIds?: number[] }
) {
  requireOwner(session);
  if (!data.title.trim()) throw new Error("Titel er påkrævet");

  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, data.projectId)).limit(1);
  if (!project) throw new Error("Projekt findes ikke");

  const values = {
    projectId: data.projectId,
    title: data.title.trim(),
    description: data.description?.trim() || undefined,
    createdBy: session.user.id,
  };

  const tagIds = dedupeTagProjectIds(data.projectId, data.tagProjectIds);
  if (tagIds.length === 0) {
    const [created] = await db.insert(extraWorkCases).values(values).returning();
    return created;
  }

  // The tag rows need the case's id, so they can't be pre-built independently
  // for db.batch the way updateExtraWorkCaseLocation's are - reserve the id
  // up front instead, so both inserts can still be sent together as one
  // atomic batch. Without this, a failure on the second insert (e.g. a stale
  // tag project id) would otherwise leave an orphaned, tag-less case row
  // from the first insert already committed.
  const reserved = await db.execute<{ nextval: string }>(sql`select nextval('extra_work_cases_id_seq') as nextval`);
  const id = Number(reserved.rows[0].nextval);
  const [[created]] = await db.batch([
    db.insert(extraWorkCases).values({ id, ...values }).returning(),
    db.insert(extraWorkCaseTags).values(tagIds.map((projectId) => ({ extraWorkCaseId: id, projectId }))),
  ]);
  return created;
}

/**
 * The options for the Blok/Etape location picker: projectId's tree's top
 * node (the "hele etapen" choice - a case can legitimately live there, e.g.
 * "Trappe", "BYGGEPLADS") plus that top node's direct Bloks, resolved the
 * same way regardless of which node in the tree projectId itself is.
 * Two-level only (top + its direct children), matching every real project
 * tree seen so far (no case has needed a third, Etape-under-Project, level
 * for its own location picker yet).
 */
export async function getExtraWorkLocationOptions(
  session: AppSession,
  projectId: number
): Promise<{ topId: number; topName: string; bloks: { id: number; name: string }[] }> {
  await getProjectDetail(session, projectId);
  const byId = await getAllProjectNodes();
  const topId = rootOf(projectId, byId);

  const [topRow] = await db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.id, topId));
  const bloks = await db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.parentProjectId, topId));

  return { topId: topRow.id, topName: topRow.name, bloks };
}

/** Every extra-work case anywhere in projectId's tree (its own node, its Etaper, and their Bloks). */
export async function listExtraWorkCasesForProject(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  const byId = await getAllProjectNodes();
  const treeIds = treeIdsOf(rootOf(projectId, byId), byId);

  const caseRowShape = {
    id: extraWorkCases.id,
    projectId: extraWorkCases.projectId,
    projectName: projects.name,
    title: extraWorkCases.title,
    description: extraWorkCases.description,
    status: extraWorkCases.status,
    createdAt: extraWorkCases.createdAt,
  };

  const byPrimary = await db
    .select(caseRowShape)
    .from(extraWorkCases)
    .innerJoin(projects, eq(extraWorkCases.projectId, projects.id))
    .where(inArray(extraWorkCases.projectId, treeIds));

  // A case also tagged (not primary) to a node in this tree - e.g. one that
  // genuinely spans two Bloks - shows up here too, without appearing twice:
  // primaryIds excludes it from this second lookup whenever it already
  // matched by its primary projectId above.
  const primaryIds = new Set(byPrimary.map((c) => c.id));
  const tagMatches = await db
    .select({ extraWorkCaseId: extraWorkCaseTags.extraWorkCaseId })
    .from(extraWorkCaseTags)
    .where(inArray(extraWorkCaseTags.projectId, treeIds));
  const taggedOnlyIds = [...new Set(tagMatches.map((t) => t.extraWorkCaseId))].filter((id) => !primaryIds.has(id));

  const byTag =
    taggedOnlyIds.length > 0
      ? await db
          .select(caseRowShape)
          .from(extraWorkCases)
          .innerJoin(projects, eq(extraWorkCases.projectId, projects.id))
          .where(inArray(extraWorkCases.id, taggedOnlyIds))
      : [];

  return [...byPrimary, ...byTag];
}

/** Every open extra-work case company-wide, for the owner's manual time-entry dialog on the company-wide Timer page - small firm, small list, no need to scope to one project's tree first. */
export async function listAllOpenExtraWorkCases(session: AppSession) {
  requireOwner(session);
  return db
    .select({
      id: extraWorkCases.id,
      projectId: extraWorkCases.projectId,
      projectName: projects.name,
      title: extraWorkCases.title,
    })
    .from(extraWorkCases)
    .innerJoin(projects, eq(extraWorkCases.projectId, projects.id))
    .where(eq(extraWorkCases.status, "open"));
}

/** Open extra-work cases the calling carpenter may log time against, across every project they're assigned to. */
export async function listMyOpenExtraWorkCases(session: AppSession) {
  const assignments = await db
    .select({ projectId: projectAssignments.projectId })
    .from(projectAssignments)
    .where(and(eq(projectAssignments.userId, session.user.id), isNull(projectAssignments.removedAt)));
  if (assignments.length === 0) return [];

  const byId = await getAllProjectNodes();
  const treeIds = new Set<number>();
  for (const a of assignments) {
    for (const id of treeIdsOf(rootOf(a.projectId, byId), byId)) treeIds.add(id);
  }

  return db
    .select({
      id: extraWorkCases.id,
      projectId: extraWorkCases.projectId,
      projectName: projects.name,
      title: extraWorkCases.title,
      description: extraWorkCases.description,
    })
    .from(extraWorkCases)
    .innerJoin(projects, eq(extraWorkCases.projectId, projects.id))
    .where(and(inArray(extraWorkCases.projectId, [...treeIds]), eq(extraWorkCases.status, "open")));
}

export async function updateExtraWorkCaseStatus(session: AppSession, caseId: number, status: "open" | "completed") {
  requireOwner(session);
  const [updated] = await db.update(extraWorkCases).set({ status }).where(eq(extraWorkCases.id, caseId)).returning();
  if (!updated) throw new Error("Ekstraopgave findes ikke");
  return updated;
}

export async function updateExtraWorkCase(
  session: AppSession,
  caseId: number,
  data: { title: string; description?: string }
) {
  requireOwner(session);
  if (!data.title.trim()) throw new Error("Titel er påkrævet");
  const [updated] = await db
    .update(extraWorkCases)
    .set({ title: data.title.trim(), description: data.description?.trim() || null })
    .where(eq(extraWorkCases.id, caseId))
    .returning();
  if (!updated) throw new Error("Ekstraopgave findes ikke");
  return updated;
}

/**
 * Moves a case's primary project node (fixing a mis-attached case, e.g. one
 * created on the wrong Blok/Etape) and replaces its secondary tag set in one
 * atomic step. The case's own time entries are cascaded to the new primary
 * project too, so "a time entry's projectId always mirrors its case's"
 * (see timeEntries.projectId above) keeps holding, and the bonus/time-target
 * engine immediately reads the moved hours at the new location, never both.
 *
 * Runs as one db.batch call, not db.transaction: this codebase's
 * drizzle-orm/neon-http driver has no transaction support (it throws "No
 * transactions support in neon-http driver") - db.batch is the HTTP driver's
 * actual atomic mechanism (a single all-or-nothing request to Neon), so a
 * failure here leaves the case entirely unmoved rather than half-moved.
 */
export async function updateExtraWorkCaseLocation(
  session: AppSession,
  caseId: number,
  newProjectId: number,
  tagProjectIds: number[]
) {
  requireOwner(session);

  const existing = await getExtraWorkCaseById(caseId);
  if (!existing) throw new Error("Ekstraopgave findes ikke");

  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, newProjectId)).limit(1);
  if (!project) throw new Error("Projekt findes ikke");

  const tagIds = dedupeTagProjectIds(newProjectId, tagProjectIds);

  if (tagIds.length > 0) {
    const [updatedRows] = await db.batch([
      db.update(extraWorkCases).set({ projectId: newProjectId }).where(eq(extraWorkCases.id, caseId)).returning(),
      db.update(timeEntries).set({ projectId: newProjectId }).where(eq(timeEntries.extraWorkCaseId, caseId)),
      db.delete(extraWorkCaseTags).where(eq(extraWorkCaseTags.extraWorkCaseId, caseId)),
      db.insert(extraWorkCaseTags).values(tagIds.map((projectId) => ({ extraWorkCaseId: caseId, projectId }))),
    ]);
    return updatedRows[0];
  }

  const [updatedRows] = await db.batch([
    db.update(extraWorkCases).set({ projectId: newProjectId }).where(eq(extraWorkCases.id, caseId)).returning(),
    db.update(timeEntries).set({ projectId: newProjectId }).where(eq(timeEntries.extraWorkCaseId, caseId)),
    db.delete(extraWorkCaseTags).where(eq(extraWorkCaseTags.extraWorkCaseId, caseId)),
  ]);
  return updatedRows[0];
}

/**
 * Hard delete. Time entries already logged against the case aren't deleted -
 * they're converted back to normal production time (extraWorkCaseId cleared,
 * bonusEligible restored to true, mirroring resolveExtraWork's null branch in
 * time-entries.ts) so removing a mis-created case never erases a carpenter's
 * logged hours. That update must happen before the delete: a CHECK constraint
 * ties extraWorkCaseId and bonusEligible together, and the FK would otherwise
 * block deleting a case rows still reference.
 */
export async function deleteExtraWorkCase(session: AppSession, caseId: number) {
  requireOwner(session);
  await db
    .update(timeEntries)
    .set({ extraWorkCaseId: null, bonusEligible: true })
    .where(eq(timeEntries.extraWorkCaseId, caseId));
  const [deleted] = await db
    .delete(extraWorkCases)
    .where(eq(extraWorkCases.id, caseId))
    .returning({ id: extraWorkCases.id });
  if (!deleted) throw new Error("Ekstraopgave findes ikke");
}

/** Time logged against a single extra-work case, broken down per carpenter. */
export async function getExtraWorkCaseHours(session: AppSession, caseId: number) {
  requireOwner(session);

  const rows = await db
    .select({
      userId: timeEntries.userId,
      userName: users.name,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .where(and(eq(timeEntries.extraWorkCaseId, caseId), eq(timeEntries.type, "work")));

  const byUser = new Map<number, { userId: number; userName: string; totalMinutes: number }>();
  const now = new Date();
  for (const row of rows) {
    const endTime = row.endedAt ?? now;
    const minutes = (endTime.getTime() - row.startedAt.getTime()) / 60000;
    const existing = byUser.get(row.userId);
    if (existing) {
      existing.totalMinutes += minutes;
    } else {
      byUser.set(row.userId, { userId: row.userId, userName: row.userName, totalMinutes: minutes });
    }
  }

  const entries = [...byUser.values()].sort((a, b) => b.totalMinutes - a.totalMinutes);
  const totalMinutes = entries.reduce((sum, e) => sum + e.totalMinutes, 0);
  return { entries, totalMinutes };
}

/** Each case's secondary tag project ids, for a whole list at once (e.g. so the
 * Ekstraopgaver panel can pass a case's current tags into its move dialog). */
export async function getExtraWorkCaseTagsByCaseIds(session: AppSession, caseIds: number[]): Promise<Map<number, number[]>> {
  requireOwner(session);
  if (caseIds.length === 0) return new Map();

  const rows = await db
    .select({ extraWorkCaseId: extraWorkCaseTags.extraWorkCaseId, projectId: extraWorkCaseTags.projectId })
    .from(extraWorkCaseTags)
    .where(inArray(extraWorkCaseTags.extraWorkCaseId, caseIds));

  const byCase = new Map<number, number[]>();
  for (const row of rows) {
    const list = byCase.get(row.extraWorkCaseId) ?? [];
    list.push(row.projectId);
    byCase.set(row.extraWorkCaseId, list);
  }
  return byCase;
}

/** Total time logged per case, for a whole list at once (e.g. the Ekstraopgaver
 * panel) - one grouped query instead of one getExtraWorkCaseHours call per case. */
export async function getExtraWorkCaseHoursTotals(session: AppSession, caseIds: number[]): Promise<Map<number, number>> {
  requireOwner(session);
  if (caseIds.length === 0) return new Map();

  const rows = await db
    .select({
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
    })
    .from(timeEntries)
    .where(and(inArray(timeEntries.extraWorkCaseId, caseIds), eq(timeEntries.type, "work")));

  const now = new Date();
  const totals = new Map<number, number>();
  for (const row of rows) {
    const caseId = row.extraWorkCaseId!;
    const minutes = ((row.endedAt ?? now).getTime() - row.startedAt.getTime()) / 60000;
    totals.set(caseId, (totals.get(caseId) ?? 0) + minutes);
  }
  return totals;
}
