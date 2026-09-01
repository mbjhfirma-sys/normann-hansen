import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectPhotos } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectPhotos(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(projectPhotos).where(eq(projectPhotos.projectId, projectId));
}

export async function createProjectPhoto(
  session: AppSession,
  projectId: number,
  data: { blobUrl: string; note?: string }
) {
  await getProjectDetail(session, projectId);
  const [photo] = await db
    .insert(projectPhotos)
    .values({ projectId, userId: session.user.id, blobUrl: data.blobUrl, note: data.note })
    .returning();
  return photo;
}
