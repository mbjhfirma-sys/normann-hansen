import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectDocuments } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectDocuments(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(projectDocuments).where(eq(projectDocuments.projectId, projectId));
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
