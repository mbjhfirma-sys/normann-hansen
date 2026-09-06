import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projectPhotos, users } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectPhotos(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({
      id: projectPhotos.id,
      blobUrl: projectPhotos.blobUrl,
      note: projectPhotos.note,
      createdAt: projectPhotos.createdAt,
      userId: projectPhotos.userId,
      userName: users.name,
    })
    .from(projectPhotos)
    .innerJoin(users, eq(projectPhotos.userId, users.id))
    .where(eq(projectPhotos.projectId, projectId))
    .orderBy(desc(projectPhotos.createdAt));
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
