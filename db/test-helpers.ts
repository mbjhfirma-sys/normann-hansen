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

function isForeignKeyViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  if ((err as { code?: unknown }).code === "23503") return true;
  const cause = (err as { cause?: unknown }).cause;
  return !!cause && typeof cause === "object" && (cause as { code?: unknown }).code === "23503";
}

export async function deleteTestUser(id: number) {
  // createProject now auto-assigns every active carpenter to a new top-level
  // project (see lib/data/projects.ts), so a throwaway test carpenter can be
  // swept into an unrelated, concurrently-running test's project without the
  // owning test knowing about it. Clearing any project_assignments row for
  // this user first - regardless of which project - handles that for every
  // test that doesn't already manage its own assignments explicitly (a
  // no-op for the ones that do).
  //
  // The two deletes below aren't transactional (this driver/codebase doesn't
  // use transactions), so a concurrent createProject can still insert a
  // fresh assignment row for this user in the gap between them. Retry a
  // few times rather than failing outright - the window a retry has to beat
  // is just "one more concurrent insert", not the original's.
  for (let attempt = 1; attempt <= 5; attempt++) {
    await db.delete(projectAssignments).where(eq(projectAssignments.userId, id));
    try {
      await db.delete(users).where(eq(users.id, id));
      return;
    } catch (err) {
      if (!isForeignKeyViolation(err) || attempt === 5) throw err;
    }
  }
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
