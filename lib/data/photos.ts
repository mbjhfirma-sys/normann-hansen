import { and, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db";
import { projectPhotos, users, tasks, extraWorkCases } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";
import { listExtraWorkCasesForProject } from "./extra-work";
import { copenhagenDateTimeToUTC } from "@/lib/time";
import { addDays } from "@/lib/calendar-week";

export type PhotoFilter = {
  taskId?: number;
  extraWorkCaseId?: number;
  uploaderId?: number;
  from?: string; // Copenhagen date string, inclusive
  to?: string; // Copenhagen date string, inclusive
};

export async function listProjectPhotos(session: AppSession, projectId: number, filters: PhotoFilter = {}) {
  await getProjectDetail(session, projectId);

  const conditions = [eq(projectPhotos.projectId, projectId)];
  if (filters.taskId != null) conditions.push(eq(projectPhotos.taskId, filters.taskId));
  if (filters.extraWorkCaseId != null) conditions.push(eq(projectPhotos.extraWorkCaseId, filters.extraWorkCaseId));
  if (filters.uploaderId != null) conditions.push(eq(projectPhotos.userId, filters.uploaderId));
  if (filters.from) conditions.push(gte(projectPhotos.createdAt, copenhagenDateTimeToUTC(filters.from, "00:00")));
  if (filters.to) conditions.push(lt(projectPhotos.createdAt, copenhagenDateTimeToUTC(addDays(filters.to, 1), "00:00")));

  return db
    .select({
      id: projectPhotos.id,
      blobUrl: projectPhotos.blobUrl,
      note: projectPhotos.note,
      createdAt: projectPhotos.createdAt,
      userId: projectPhotos.userId,
      userName: users.name,
      taskId: projectPhotos.taskId,
      taskTitle: tasks.title,
      extraWorkCaseId: projectPhotos.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
    })
    .from(projectPhotos)
    .innerJoin(users, eq(projectPhotos.userId, users.id))
    .leftJoin(tasks, eq(projectPhotos.taskId, tasks.id))
    .leftJoin(extraWorkCases, eq(projectPhotos.extraWorkCaseId, extraWorkCases.id))
    .where(and(...conditions))
    .orderBy(desc(projectPhotos.createdAt));
}

export async function createProjectPhoto(
  session: AppSession,
  projectId: number,
  data: { blobUrl: string; note?: string; taskId?: number; extraWorkCaseId?: number }
) {
  await getProjectDetail(session, projectId);

  if (data.taskId != null && data.extraWorkCaseId != null) {
    throw new Error("Et billede kan kun tagges til én opgave eller ekstraopgave, ikke begge");
  }

  // taskId is scoped to exactly this project node - tasks have no tree-wide
  // precedent anywhere else in the app (unlike extraWorkCaseId below).
  if (data.taskId != null) {
    const [task] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, data.taskId), eq(tasks.projectId, projectId)))
      .limit(1);
    if (!task) throw new Error("Opgave findes ikke på dette projekt");
  }

  // extraWorkCaseId is scoped tree-wide (project/Etape/Blok), matching how
  // extra-work cases themselves are already resolved - reuse that existing
  // scoping rather than re-deriving the tree walk here.
  if (data.extraWorkCaseId != null) {
    const cases = await listExtraWorkCasesForProject(session, projectId);
    if (!cases.some((c) => c.id === data.extraWorkCaseId)) {
      throw new Error("Ekstraopgave findes ikke på dette projekt");
    }
  }

  const [photo] = await db
    .insert(projectPhotos)
    .values({
      projectId,
      userId: session.user.id,
      blobUrl: data.blobUrl,
      note: data.note,
      taskId: data.taskId,
      extraWorkCaseId: data.extraWorkCaseId,
    })
    .returning();
  return photo;
}
