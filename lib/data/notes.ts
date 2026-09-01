import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projectNotes, users } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectNotes(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({
      id: projectNotes.id,
      body: projectNotes.body,
      createdAt: projectNotes.createdAt,
      userId: projectNotes.userId,
      userName: users.name,
    })
    .from(projectNotes)
    .innerJoin(users, eq(projectNotes.userId, users.id))
    .where(eq(projectNotes.projectId, projectId))
    .orderBy(desc(projectNotes.createdAt));
}

export async function createProjectNote(session: AppSession, projectId: number, body: string) {
  await getProjectDetail(session, projectId);
  const [note] = await db.insert(projectNotes).values({ projectId, userId: session.user.id, body }).returning();
  return note;
}
