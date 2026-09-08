import { eq } from "drizzle-orm";
import { db } from "./index";
import {
  users,
  projects,
  tasks,
  projectPhotos,
  projectDocuments,
  projectNotes,
  projectAssignments,
  companySettings,
  materialRequests,
} from "./schema";
import { hashPassword } from "@/lib/password";

export async function createTestUser(
  overrides: Partial<{ name: string; username: string; role: "owner" | "carpenter" }> = {}
) {
  const suffix = Math.random().toString(36).slice(2, 10);
  const [user] = await db
    .insert(users)
    .values({
      name: overrides.name ?? `Test User ${suffix}`,
      username: overrides.username ?? `test_${suffix}`,
      email: `test-${suffix}@example.com`,
      passwordHash: await hashPassword("test-password"),
      role: overrides.role ?? "carpenter",
    })
    .returning();
  return user;
}

export async function createTestProject(
  overrides: Partial<{
    name: string;
    address: string;
    status: "planned" | "active" | "completed";
    endDate: string;
    parentProjectId: number;
  }> = {}
) {
  const [project] = await db
    .insert(projects)
    .values({
      name: overrides.name ?? "Test Project",
      address: overrides.address ?? "Test Address 1",
      status: overrides.status ?? "active",
      endDate: overrides.endDate,
      parentProjectId: overrides.parentProjectId,
    })
    .returning();
  return project;
}

export async function deleteTestUser(id: number) {
  await db.delete(users).where(eq(users.id, id));
}

export async function deleteTestProject(id: number) {
  await db.delete(projects).where(eq(projects.id, id));
}

export async function deleteAllTasksForProject(projectId: number) {
  await db.delete(tasks).where(eq(tasks.projectId, projectId));
}

export async function deleteAllPhotosForProject(projectId: number) {
  await db.delete(projectPhotos).where(eq(projectPhotos.projectId, projectId));
}

export async function deleteAllDocumentsForProject(projectId: number) {
  await db.delete(projectDocuments).where(eq(projectDocuments.projectId, projectId));
}

export async function deleteAllNotesForProject(projectId: number) {
  await db.delete(projectNotes).where(eq(projectNotes.projectId, projectId));
}

export async function deleteAllAssignmentsForProject(projectId: number) {
  await db.delete(projectAssignments).where(eq(projectAssignments.projectId, projectId));
}

export async function deleteAllMaterialRequestsForProject(projectId: number) {
  await db.delete(materialRequests).where(eq(materialRequests.projectId, projectId));
}

export async function deleteAllCompanySettings() {
  await db.delete(companySettings);
}
