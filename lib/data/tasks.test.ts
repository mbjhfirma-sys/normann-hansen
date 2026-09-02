import { describe, it, expect, afterEach } from "vitest";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllTasksForProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { projectAssignments } from "@/db/schema";
import { db } from "@/db";
import { listTasks, createTask, updateTaskStatus, reorderTasks } from "./tasks";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  for (const id of cleanupProjects.splice(0)) {
    await deleteAllTasksForProject(id);
    await deleteAllAssignmentsForProject(id);
    await deleteTestProject(id);
  }
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("tasks data layer", () => {
  it("creates tasks with sequential positions, updates status, and reorders", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const first = await createTask(ownerSession(owner.id), project.id, "Demonter tag");
    const second = await createTask(ownerSession(owner.id), project.id, "Monter undertag");
    expect(first.position).toBe(0);
    expect(second.position).toBe(1);

    const updated = await updateTaskStatus(ownerSession(owner.id), first.id, "completed");
    expect(updated.status).toBe("completed");

    const reordered = await reorderTasks(ownerSession(owner.id), project.id, [second.id, first.id]);
    expect(reordered.map((t) => t.id)).toEqual([second.id, first.id]);
    // Extended timeout: every mutation now scopes itself via getProjectDetail, which
    // adds DB round trips to an already round-trip-heavy test against remote Neon.
  }, 20000);

  it("rejects a carpenter not assigned to the project from listing tasks", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await createTask(ownerSession(owner.id), project.id, "Demonter tag");

    await expect(listTasks(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
  });

  it("allows an assigned carpenter to complete a task", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const task = await createTask(ownerSession(owner.id), project.id, "Demonter tag");

    const updated = await updateTaskStatus(carpenterSession(carpenter.id), task.id, "completed");
    expect(updated.status).toBe("completed");
  });

  it("rejects an unassigned carpenter from completing a task", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const task = await createTask(ownerSession(owner.id), project.id, "Demonter tag");

    await expect(updateTaskStatus(carpenterSession(carpenter.id), task.id, "completed")).rejects.toThrow(
      "Not authorized"
    );
  });
});
