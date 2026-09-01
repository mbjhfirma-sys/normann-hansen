import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function listTasks(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.position));
}

export async function createTask(session: AppSession, projectId: number, title: string) {
  requireOwner(session);
  await getProjectDetail(session, projectId);
  const existing = await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  const position = existing.length;
  const [task] = await db.insert(tasks).values({ projectId, title, position }).returning();
  return task;
}

export async function updateTaskStatus(
  session: AppSession,
  taskId: number,
  status: "not_started" | "in_progress" | "completed"
) {
  requireOwner(session);
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!existing) throw new Error("Task not found");
  await getProjectDetail(session, existing.projectId);
  const [task] = await db.update(tasks).set({ status }).where(eq(tasks.id, taskId)).returning();
  return task;
}

export async function reorderTasks(session: AppSession, projectId: number, orderedIds: number[]) {
  requireOwner(session);
  await getProjectDetail(session, projectId);
  await Promise.all(orderedIds.map((id, index) => db.update(tasks).set({ position: index }).where(eq(tasks.id, id))));
  return db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.position));
}
