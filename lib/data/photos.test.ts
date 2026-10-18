import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllPhotosForProject,
  deleteAllTasksForProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { projectPhotos, projectAssignments, extraWorkCases } from "@/db/schema";
import { db } from "@/db";
import { listProjectPhotos, createProjectPhoto } from "./photos";
import { createProject } from "./projects";
import { createTask } from "./tasks";
import { createExtraWorkCase } from "./extra-work";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  const projectIds = cleanupProjects.splice(0);
  await Promise.all(projectIds.map(deleteAllPhotosForProject));
  await Promise.all(projectIds.map(deleteAllTasksForProject));
  await Promise.all(projectIds.map(deleteAllAssignmentsForProject));
  await Promise.all(projectIds.map(deleteTestProject));
  await Promise.all(cleanupUsers.splice(0).map(deleteTestUser));
});

function sessionFor(user: { id: number; role: "owner" | "carpenter" }): AppSession {
  return { user: { id: user.id, role: user.role } };
}

describe("createProjectPhoto", () => {
  it("tags a photo to a task on the same project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const task = await createTask(sessionFor(owner), project.id, "Montering af vinduer");

    const photo = await createProjectPhoto(sessionFor(owner), project.id, { blobUrl: "https://blob.test/a.jpg", taskId: task.id });
    expect(photo.taskId).toBe(task.id);
    expect(photo.extraWorkCaseId).toBeNull();
  });

  it("rejects a task that belongs to a different project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const projectA = await createTestProject({ name: "Project A" });
    cleanupProjects.push(projectA.id);
    const projectB = await createTestProject({ name: "Project B" });
    cleanupProjects.push(projectB.id);
    const taskOnB = await createTask(sessionFor(owner), projectB.id, "Opgave på B");

    await expect(
      createProjectPhoto(sessionFor(owner), projectA.id, { blobUrl: "https://blob.test/a.jpg", taskId: taskOnB.id })
    ).rejects.toThrow("Opgave findes ikke på dette projekt");
  });

  it("tags a photo to an extra-work case belonging to an ancestor Etape (tree-wide scoping)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject({ name: "Søndervænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Blok 1", parentProjectId: etape.id });
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: etape.id, title: "Flyt døråbning" });

    try {
      const photo = await createProjectPhoto(sessionFor(owner), blok.id, {
        blobUrl: "https://blob.test/a.jpg",
        extraWorkCaseId: workCase.id,
      });
      expect(photo.extraWorkCaseId).toBe(workCase.id);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
      await deleteAllPhotosForProject(blok.id);
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("rejects an extra-work case that belongs to an unrelated project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const projectA = await createTestProject({ name: "Project A" });
    cleanupProjects.push(projectA.id);
    const projectB = await createTestProject({ name: "Project B" });
    cleanupProjects.push(projectB.id);
    const caseOnB = await createExtraWorkCase(sessionFor(owner), { projectId: projectB.id, title: "Ekstra på B" });

    try {
      await expect(
        createProjectPhoto(sessionFor(owner), projectA.id, { blobUrl: "https://blob.test/a.jpg", extraWorkCaseId: caseOnB.id })
      ).rejects.toThrow("Ekstraopgave findes ikke på dette projekt");
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, caseOnB.id));
    }
  });

  it("rejects setting both taskId and extraWorkCaseId, before any insert is attempted", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const task = await createTask(sessionFor(owner), project.id, "En opgave");
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Ekstra" });

    try {
      await expect(
        createProjectPhoto(sessionFor(owner), project.id, { blobUrl: "https://blob.test/a.jpg", taskId: task.id, extraWorkCaseId: workCase.id })
      ).rejects.toThrow("Et billede kan kun tagges til én opgave eller ekstraopgave, ikke begge");

      const photos = await listProjectPhotos(sessionFor(owner), project.id);
      expect(photos).toHaveLength(0);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("is rejected at the database level by the single-tag CHECK constraint, even bypassing the app guard", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const task = await createTask(sessionFor(owner), project.id, "En opgave");
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Ekstra" });

    try {
      await expect(
        db.insert(projectPhotos).values({
          projectId: project.id,
          userId: owner.id,
          blobUrl: "https://blob.test/a.jpg",
          taskId: task.id,
          extraWorkCaseId: workCase.id,
        })
      ).rejects.toThrow();
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });
});

describe("listProjectPhotos filters", () => {
  it("filters by taskId, extraWorkCaseId, uploaderId, and date range", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const task = await createTask(sessionFor(owner), project.id, "En opgave");
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Ekstra" });

    const taggedToTask = await createProjectPhoto(sessionFor(owner), project.id, { blobUrl: "https://blob.test/task.jpg", taskId: task.id });
    const taggedToCase = await createProjectPhoto(sessionFor(owner), project.id, {
      blobUrl: "https://blob.test/case.jpg",
      extraWorkCaseId: workCase.id,
    });
    const byCarpenter = await createProjectPhoto(sessionFor(carpenter), project.id, { blobUrl: "https://blob.test/carpenter.jpg" });

    try {
      const byTask = await listProjectPhotos(sessionFor(owner), project.id, { taskId: task.id });
      expect(byTask.map((p) => p.id)).toEqual([taggedToTask.id]);

      const byCase = await listProjectPhotos(sessionFor(owner), project.id, { extraWorkCaseId: workCase.id });
      expect(byCase.map((p) => p.id)).toEqual([taggedToCase.id]);

      const byUploader = await listProjectPhotos(sessionFor(owner), project.id, { uploaderId: carpenter.id });
      expect(byUploader.map((p) => p.id)).toEqual([byCarpenter.id]);

      const outOfRange = await listProjectPhotos(sessionFor(owner), project.id, { from: "2020-01-01", to: "2020-01-02" });
      expect(outOfRange).toHaveLength(0);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });
});
