import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
  deleteAllTasksForProject,
  deleteAllPhotosForProject,
  deleteAllDocumentsForProject,
  deleteAllNotesForProject,
} from "@/db/test-helpers";
import { projects, projectAssignments, tasks, timeEntries, projectPhotos, projectDocuments, projectNotes } from "@/db/schema";
import { db } from "@/db";
import {
  listProjects,
  createProject,
  getProjectAssignees,
  listMyProjects,
  getProjectsOverview,
  getProjectActivity,
  updateProjectStatus,
  deleteProject,
} from "./projects";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  const projectIds = cleanupProjects.splice(0);
  const userIds = cleanupUsers.splice(0);
  await Promise.all(projectIds.map(deleteAllAssignmentsForProject));
  await Promise.all(projectIds.map(deleteTestProject));
  await Promise.all(userIds.map(deleteTestUser));
});

function sessionFor(user: { id: number; role: "owner" | "carpenter" }): AppSession {
  return { user: { id: user.id, role: user.role } };
}

describe("listProjects", () => {
  it("returns projects for an owner session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject({ name: "Integration Test Project" });
    cleanupProjects.push(project.id);

    const result = await listProjects(sessionFor(owner));
    expect(result.some((p) => p.id === project.id)).toBe(true);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(listProjects(sessionFor(carpenter))).rejects.toThrow("Not authorized");
  });
});

describe("createProject", () => {
  it("creates a project for an owner session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const project = await createProject(sessionFor(owner), {
      name: "New Roof",
      address: "Testvej 1, 1000 Test",
    });
    cleanupProjects.push(project.id);

    expect(project.name).toBe("New Roof");
    expect(project.status).toBe("planned");
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      createProject(sessionFor(carpenter), { name: "New Roof", address: "Testvej 1, 1000 Test" })
    ).rejects.toThrow("Not authorized");
  });
});

describe("listMyProjects", () => {
  it("returns only projects the caller is assigned to", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const assignedProject = await createTestProject({ name: "Assigned To Me" });
    cleanupProjects.push(assignedProject.id);
    const unassignedProject = await createTestProject({ name: "Not Mine" });
    cleanupProjects.push(unassignedProject.id);

    await db.insert(projectAssignments).values({ projectId: assignedProject.id, userId: carpenter.id });

    const result = await listMyProjects(sessionFor(carpenter));
    expect(result.some((p) => p.name === "Assigned To Me")).toBe(true);
    expect(result.some((p) => p.name === "Not Mine")).toBe(false);
  });
});

describe("getProjectsOverview", () => {
  it("reports real task completion, team, week hours, and overdue status", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const onTrack = await createTestProject({ name: "On Track Project", status: "active" });
    cleanupProjects.push(onTrack.id);
    const overdue = await createTestProject({ name: "Overdue Project", status: "active", endDate: "2020-01-01" });
    cleanupProjects.push(overdue.id);

    await db.insert(projectAssignments).values({ projectId: onTrack.id, userId: carpenter.id });
    await db.insert(tasks).values({ projectId: onTrack.id, title: "Task 1", status: "completed" });
    await db.insert(tasks).values({ projectId: onTrack.id, title: "Task 2", status: "not_started" });

    const weekStart = "2026-09-07";
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: onTrack.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T11:00:00Z"),
      })
      .returning();

    try {
      const rows = await getProjectsOverview(sessionFor(owner), weekStart);
      const onTrackRow = rows.find((r) => r.id === onTrack.id)!;
      const overdueRow = rows.find((r) => r.id === overdue.id)!;

      expect(onTrackRow.taskCount).toBe(2);
      expect(onTrackRow.completedTaskCount).toBe(1);
      expect(onTrackRow.team.some((m) => m.id === carpenter.id)).toBe(true);
      expect(onTrackRow.weekMinutes).toBe(240);
      expect(onTrackRow.overdue).toBe(false);
      expect(overdueRow.overdue).toBe(true);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
      await deleteAllTasksForProject(onTrack.id);
    }
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(getProjectsOverview(sessionFor(carpenter), "2026-09-07")).rejects.toThrow("Not authorized");
  });
});

describe("getProjectActivity", () => {
  it("merges real photo, document, and note events with the project's own creation, newest first", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await db.insert(projectPhotos).values({ projectId: project.id, userId: carpenter.id, blobUrl: "https://blob.test/a.jpg" });
    await db.insert(projectDocuments).values({
      projectId: project.id,
      uploadedBy: carpenter.id,
      blobUrl: "https://blob.test/a.pdf",
      filename: "tegning.pdf",
    });
    await db.insert(projectNotes).values({ projectId: project.id, userId: carpenter.id, body: "Husk stiger" });

    try {
      const activity = await getProjectActivity(sessionFor(owner), project.id);

      expect(activity.some((a) => a.kind === "photo" && a.actorName === carpenter.name)).toBe(true);
      expect(activity.some((a) => a.kind === "document" && a.filename === "tegning.pdf")).toBe(true);
      expect(activity.some((a) => a.kind === "note" && a.actorName === carpenter.name)).toBe(true);
      expect(activity.some((a) => a.kind === "created")).toBe(true);

      for (let i = 1; i < activity.length; i++) {
        expect(activity[i - 1].createdAt.getTime()).toBeGreaterThanOrEqual(activity[i].createdAt.getTime());
      }
    } finally {
      await deleteAllPhotosForProject(project.id);
      await deleteAllDocumentsForProject(project.id);
      await deleteAllNotesForProject(project.id);
    }
  });

  it("rejects a carpenter session with no assignment", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getProjectActivity(sessionFor(carpenter), project.id)).rejects.toThrow("Not authorized");
  });
});

describe("getProjectAssignees", () => {
  it("returns assigned users for an authorized session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });

    const assignees = await getProjectAssignees(sessionFor(owner), project.id);
    expect(assignees.some((a) => a.id === carpenter.id)).toBe(true);
  });
});

describe("updateProjectStatus", () => {
  it("lets the owner change status, rejects a carpenter, and rejects an unknown project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ status: "active" });
    cleanupProjects.push(project.id);

    const updated = await updateProjectStatus(sessionFor(owner), project.id, "completed");
    expect(updated.status).toBe("completed");

    await expect(updateProjectStatus(sessionFor(carpenter), project.id, "planned")).rejects.toThrow("Not authorized");
    await expect(updateProjectStatus(sessionFor(owner), 999999, "planned")).rejects.toThrow("Project not found");
  });
});

describe("deleteProject", () => {
  it("removes the project along with its assignments, tasks, and photos", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();

    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const [task] = await db.insert(tasks).values({ projectId: project.id, title: "Test task" }).returning();
    const [photo] = await db
      .insert(projectPhotos)
      .values({ projectId: project.id, userId: carpenter.id, blobUrl: "https://example.com/x.png" })
      .returning();

    await deleteProject(sessionFor(owner), project.id);

    expect(await db.select().from(projects).where(eq(projects.id, project.id))).toHaveLength(0);
    expect(await db.select().from(projectAssignments).where(eq(projectAssignments.projectId, project.id))).toHaveLength(0);
    expect(await db.select().from(tasks).where(eq(tasks.id, task.id))).toHaveLength(0);
    expect(await db.select().from(projectPhotos).where(eq(projectPhotos.id, photo.id))).toHaveLength(0);
  }, 15000);

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(deleteProject(sessionFor(carpenter), project.id)).rejects.toThrow("Not authorized");
  });

  it("refuses to delete a project that has phases", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const parent = await createTestProject();
    cleanupProjects.push(parent.id);
    const phase = await createProject(sessionFor(owner), { name: "Phase 1", address: "Test", parentProjectId: parent.id });

    await expect(deleteProject(sessionFor(owner), parent.id)).rejects.toThrow("faser");

    await deleteTestProject(phase.id);
  });
});
