import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, projectAssignments, users } from "@/db/schema";
import type { AppSession } from "./session";

export async function listProjects(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
  return db.select().from(projects);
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
  data: { name: string; address: string; description?: string; startDate?: string; endDate?: string }
) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
  const [project] = await db
    .insert(projects)
    .values({
      name: data.name,
      address: data.address,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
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
