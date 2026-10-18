import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, timeEntries, projectAssignments } from "@/db/schema";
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
  resetCarpenterPassword,
  updateCarpenterUsername,
  getEmployeeWeekHours,
  getMyWeekHours,
  getEmployeeProjects,
  getMyWelcomeStatus,
  markWelcomeSeen,
} from "./users";
import { verifyPassword } from "@/lib/password";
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
  it("creates a carpenter with a hashed password and never returns the hash", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const username = `new_${Date.now()}`;

    const created = await createCarpenter(ownerSession(owner.id), {
      name: "Ny Tømrer",
      username,
      password: "startpassword",
    });
    cleanupUsers.push(created.id);

    expect(created.role).toBe("carpenter");
    expect(created.username).toBe(username);
    expect(created).not.toHaveProperty("passwordHash");

    const [row] = await db.select().from(users).where(eq(users.id, created.id));
    expect(row.passwordHash).not.toBe("startpassword");
    expect(await verifyPassword("startpassword", row.passwordHash)).toBe(true);
  });

  it("normalizes the username (case-insensitive, trimmed) and rejects a duplicate", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const base = `dup_${Date.now()}`;

    const first = await createCarpenter(ownerSession(owner.id), { name: "First", username: `  ${base.toUpperCase()}  `, password: "password1" });
    cleanupUsers.push(first.id);
    expect(first.username).toBe(base);

    await expect(
      createCarpenter(ownerSession(owner.id), { name: "Second", username: base.toUpperCase(), password: "password2" })
    ).rejects.toThrow("Brugernavn er allerede i brug");
  });

  it("rejects an invalid username", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(
      createCarpenter(ownerSession(owner.id), { name: "X", username: "ab", password: "password" })
    ).rejects.toThrow();
    await expect(
      createCarpenter(ownerSession(owner.id), { name: "X", username: "has space", password: "password" })
    ).rejects.toThrow();
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      createCarpenter(carpenterSession(carpenter.id), {
        name: "X",
        username: `x_${Date.now()}`,
        password: "password",
      })
    ).rejects.toThrow("Not authorized");
  });
});

describe("resetCarpenterPassword", () => {
  it("lets the owner replace a carpenter's password", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await resetCarpenterPassword(ownerSession(owner.id), carpenter.id, "brand-new-password");

    const [row] = await db.select().from(users).where(eq(users.id, carpenter.id));
    expect(await verifyPassword("brand-new-password", row.passwordHash)).toBe(true);
  });

  it("rejects a carpenter session, including resetting their own or another carpenter's password", async () => {
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await expect(resetCarpenterPassword(carpenterSession(carpenterA.id), carpenterB.id, "x")).rejects.toThrow("Not authorized");
    await expect(resetCarpenterPassword(carpenterSession(carpenterA.id), carpenterA.id, "x")).rejects.toThrow("Not authorized");
  });

  it("rejects resetting the owner's own account through this path", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(resetCarpenterPassword(ownerSession(owner.id), owner.id, "new-password")).rejects.toThrow("Employee not found");
  });
});

describe("updateCarpenterUsername", () => {
  it("lets the owner rename a carpenter's username (normalized: trimmed, lowercased)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const newUsername = `renamed_${Date.now()}`;

    const updated = await updateCarpenterUsername(ownerSession(owner.id), carpenter.id, `  ${newUsername.toUpperCase()}  `);
    expect(updated.username).toBe(newUsername);

    const [row] = await db.select().from(users).where(eq(users.id, carpenter.id));
    expect(row.username).toBe(newUsername);
  });

  it("allows saving the same username back unchanged (doesn't collide with itself)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const updated = await updateCarpenterUsername(ownerSession(owner.id), carpenter.id, carpenter.username);
    expect(updated.username).toBe(carpenter.username);
  });

  it("rejects a duplicate username already used by someone else", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await expect(updateCarpenterUsername(ownerSession(owner.id), carpenterA.id, carpenterB.username)).rejects.toThrow(
      "allerede i brug"
    );
  });

  it("rejects an invalid username", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(updateCarpenterUsername(ownerSession(owner.id), carpenter.id, "ab")).rejects.toThrow();
    await expect(updateCarpenterUsername(ownerSession(owner.id), carpenter.id, "has space")).rejects.toThrow();
  });

  it("rejects a carpenter session, including renaming their own or another carpenter's username", async () => {
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);

    await expect(updateCarpenterUsername(carpenterSession(carpenterA.id), carpenterB.id, "x_new_name")).rejects.toThrow(
      "Not authorized"
    );
    await expect(updateCarpenterUsername(carpenterSession(carpenterA.id), carpenterA.id, "x_new_name")).rejects.toThrow(
      "Not authorized"
    );
  });

  it("rejects renaming the owner's own account through this path", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(updateCarpenterUsername(ownerSession(owner.id), owner.id, "new_owner_name")).rejects.toThrow(
      "Employee not found"
    );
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

  it("counts an entry started just after Copenhagen midnight on the week's first day, even though that instant is still the previous day in UTC", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const weekStart = "2026-09-07"; // a Monday, during CEST (UTC+2)
    // 2026-09-07T00:30 Copenhagen time == 2026-09-06T22:30 UTC.
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-06T22:30:00Z"),
        endedAt: new Date("2026-09-06T23:00:00Z"),
      })
      .returning();
    cleanupEntries.push(entry.id);

    const result = await getEmployeeWeekHours(ownerSession(owner.id), carpenter.id, weekStart);
    expect(result.days[0].label).toBe("Mandag");
    expect(result.days[0].totalMinutes).toBe(30);
    expect(result.totalMinutes).toBe(30);
  });
});

describe("getEmployeeWeekHours weekend coverage", () => {
  it("includes a Sunday entry in both its own day bucket and the week's total, instead of silently dropping it", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const weekStart = "2026-09-07"; // a Monday; Sunday is 2026-09-13
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-13T07:00:00Z"),
        endedAt: new Date("2026-09-13T11:00:00Z"),
      })
      .returning();
    cleanupEntries.push(entry.id);

    const result = await getEmployeeWeekHours(ownerSession(owner.id), carpenter.id, weekStart);
    expect(result.days).toHaveLength(7);
    expect(result.days[6].label).toBe("Søndag");
    expect(result.days[6].totalMinutes).toBe(240);
    expect(result.totalMinutes).toBe(240);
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

describe("getMyWelcomeStatus / markWelcomeSeen", () => {
  it("is unseen for a new user, then seen after marking, for either role", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    expect((await getMyWelcomeStatus(ownerSession(owner.id))).hasSeenWelcome).toBe(false);
    expect((await getMyWelcomeStatus(carpenterSession(carpenter.id))).hasSeenWelcome).toBe(false);

    await markWelcomeSeen(ownerSession(owner.id));
    expect((await getMyWelcomeStatus(ownerSession(owner.id))).hasSeenWelcome).toBe(true);
    // Marking the owner's own dialog seen must not affect the carpenter's.
    expect((await getMyWelcomeStatus(carpenterSession(carpenter.id))).hasSeenWelcome).toBe(false);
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
