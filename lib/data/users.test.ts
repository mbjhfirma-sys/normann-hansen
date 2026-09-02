import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { timeEntries, projectAssignments } from "@/db/schema";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import {
  listCarpenters,
  getCarpenter,
  createCarpenter,
  getEmployeeWeekHours,
  getMyWeekHours,
  getWeeklyHoursTable,
  getEmployeeProjects,
} from "./users";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];
const cleanupEntries: number[] = [];

afterEach(async () => {
  for (const id of cleanupEntries.splice(0)) await db.delete(timeEntries).where(eq(timeEntries.id, id));
  for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("listCarpenters / getCarpenter", () => {
  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(listCarpenters(carpenterSession(carpenter.id))).rejects.toThrow("Not authorized");
  });

  it("getCarpenter returns the carpenter and throws for an unknown id", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Test Carpenter" });
    cleanupUsers.push(carpenter.id);

    const found = await getCarpenter(ownerSession(owner.id), carpenter.id);
    expect(found.name).toBe("Test Carpenter");

    await expect(getCarpenter(ownerSession(owner.id), 999999)).rejects.toThrow("Employee not found");
  });
});

describe("createCarpenter", () => {
  it("creates a carpenter with a hashed password", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const created = await createCarpenter(ownerSession(owner.id), {
      name: "Ny Tømrer",
      email: `new-${Date.now()}@example.com`,
      password: "startpassword",
    });
    cleanupUsers.push(created.id);

    expect(created.role).toBe("carpenter");
    expect(created.passwordHash).not.toBe("startpassword");
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      createCarpenter(carpenterSession(carpenter.id), {
        name: "X",
        email: "x@example.com",
        password: "password",
      })
    ).rejects.toThrow("Not authorized");
  });
});

describe("getEmployeeWeekHours", () => {
  it("sums closed work entries per weekday and totals them", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const weekStart = "2026-09-07"; // a Monday
    const mondayStart = new Date("2026-09-07T07:00:00Z");
    const mondayEnd = new Date("2026-09-07T15:00:00Z");
    const [entry] = await db
      .insert(timeEntries)
      .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt: mondayStart, endedAt: mondayEnd })
      .returning();
    cleanupEntries.push(entry.id);

    const result = await getEmployeeWeekHours(ownerSession(owner.id), carpenter.id, weekStart);
    expect(result.days[0].label).toBe("Mandag");
    expect(result.days[0].totalMinutes).toBe(480);
    expect(result.totalMinutes).toBe(480);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(
      getEmployeeWeekHours(carpenterSession(carpenter.id), carpenter.id, "2026-09-07")
    ).rejects.toThrow("Not authorized");
  });
});

describe("getMyWeekHours", () => {
  it("returns the caller's own hours regardless of role", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const weekStart = "2026-09-07"; // a Monday
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-07T07:00:00Z"),
        endedAt: new Date("2026-09-07T15:00:00Z"),
      })
      .returning();
    cleanupEntries.push(entry.id);

    const result = await getMyWeekHours(carpenterSession(carpenter.id), weekStart);
    expect(result.days[0].label).toBe("Mandag");
    expect(result.days[0].totalMinutes).toBe(480);
    expect(result.totalMinutes).toBe(480);
  });
});

describe("getWeeklyHoursTable", () => {
  it("includes every carpenter, with the seeded carpenter's hours reflected", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const weekStart = "2026-09-07";
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T15:00:00Z"),
      })
      .returning();
    cleanupEntries.push(entry.id);

    const table = await getWeeklyHoursTable(ownerSession(owner.id), weekStart);
    const row = table.find((r) => r.user.id === carpenter.id);
    expect(row).toBeDefined();
    expect(row!.days[1].label).toBe("Tirsdag");
    expect(row!.days[1].totalMinutes).toBe(480);
    expect(row!.totalMinutes).toBe(480);
  });
});

describe("getEmployeeProjects", () => {
  it("returns only projects the employee is assigned to", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const assignedProject = await createTestProject({ name: "Assigned" });
    cleanupProjects.push(assignedProject.id);
    const unassignedProject = await createTestProject({ name: "Unassigned" });
    cleanupProjects.push(unassignedProject.id);

    await db.insert(projectAssignments).values({ projectId: assignedProject.id, userId: carpenter.id });

    const result = await getEmployeeProjects(ownerSession(owner.id), carpenter.id);
    expect(result.some((p) => p.name === "Assigned")).toBe(true);
    expect(result.some((p) => p.name === "Unassigned")).toBe(false);

    await deleteAllAssignmentsForProject(assignedProject.id);
  });
});
