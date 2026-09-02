import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject, deleteAllAssignmentsForProject } from "@/db/test-helpers";
import { projectAssignments } from "@/db/schema";
import { db } from "@/db";
import { listProjects, createProject, getProjectAssignees, listMyProjects } from "./projects";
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
