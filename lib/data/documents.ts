import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projectDocuments, users } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectDocuments(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({
      id: projectDocuments.id,
      blobUrl: projectDocuments.blobUrl,
      filename: projectDocuments.filename,
      createdAt: projectDocuments.createdAt,
      uploadedBy: projectDocuments.uploadedBy,
      userName: users.name,
    })
    .from(projectDocuments)
    .innerJoin(users, eq(projectDocuments.uploadedBy, users.id))
    .where(eq(projectDocuments.projectId, projectId))
    .orderBy(desc(projectDocuments.createdAt));
}

export async function createProjectDocument(
  session: AppSession,
  projectId: number,
  data: { blobUrl: string; filename: string }
) {
  await getProjectDetail(session, projectId);
  const [document] = await db
    .insert(projectDocuments)
    .values({ projectId, uploadedBy: session.user.id, blobUrl: data.blobUrl, filename: data.filename })
    .returning();
  return document;
}
