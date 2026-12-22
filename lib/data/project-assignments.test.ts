import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { projectAssignments } from "@/db/schema";
import { db } from "@/db";
import {
  createProject,
  getProjectDetail,
  getProjectAssignees,
  listMyProjects,
  ensureProjectAssignment,
  assignEmployeeToProject,
  removeProjectAssignment,
  bulkAssignEmployeesToProject,
  replaceProjectAssignment,
  listProjectAssigneesForManagement,
  listRemovedAssignments,
} from "./projects";
import { createScheduleEntry, deleteScheduleEntry } from "./schedule";
import { saveMyDayEntries } from "./time-entries";
import { listCarpenters, setCarpenterArchived } from "./users";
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

async function isAssigned(projectId: number, userId: number): Promise<boolean> {
  const rows = await db.select().from(projectAssignments).where(eq(projectAssignments.projectId, projectId));
  return rows.some((r) => r.userId === userId);
}

describe("createProject default team", () => {
  it("assigns every active (non-archived) carpenter by default to a new top-level project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const active = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(active.id);
    const archived = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(archived.id);
    await setCarpenterArchived(sessionFor(owner), archived.id, true);

    const project = await createProject(sessionFor(owner), { name: "New Project", address: "Testvej 1" });
    cleanupProjects.push(project.id);

    const assignees = await getProjectAssignees(sessionFor(owner), project.id);
    expect(assignees.some((a) => a.id === active.id)).toBe(true);
    expect(assignees.some((a) => a.id === archived.id)).toBe(false);
  });

  it("an Etape inherits its parent's current (non-removed) assignee set exactly, not a fresh active-carpenter computation", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const kept = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(kept.id);
    const removed = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(removed.id);

    // createTestProject is a raw test helper - it bypasses createProject's
    // default-assignment logic entirely, so the parent's team has to be set
    // up explicitly here before narrowing it.
    const top = await createTestProject({ name: "Parent" });
    cleanupProjects.push(top.id);
    await bulkAssignEmployeesToProject(sessionFor(owner), top.id, [kept.id, removed.id]);
    await removeProjectAssignment(sessionFor(owner), top.id, removed.id);

    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    try {
      const assignees = await getProjectAssignees(sessionFor(owner), etape.id);
      expect(assignees.some((a) => a.id === kept.id)).toBe(true);
      expect(assignees.some((a) => a.id === removed.id)).toBe(false);
    } finally {
      await deleteAllAssignmentsForProject(etape.id);
      await deleteTestProject(etape.id);
    }
  });
});

describe("listMyProjects / Etape-Blok tree", () => {
  it("excludes an Etape that has Blok children, but keeps the Bloks themselves and a plain top-level project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const etape = await createTestProject({ name: "Etape 1" });
    const blok = await createTestProject({ name: "Blok 1", parentProjectId: etape.id });
    const plainProject = await createTestProject({ name: "Skolegade 4" });
    cleanupProjects.push(plainProject.id);

    try {
      await assignEmployeeToProject(sessionFor(owner), etape.id, carpenter.id);
      await assignEmployeeToProject(sessionFor(owner), blok.id, carpenter.id);
      await assignEmployeeToProject(sessionFor(owner), plainProject.id, carpenter.id);

      const myProjects = await listMyProjects(sessionFor(carpenter));
      expect(myProjects.some((p) => p.id === etape.id)).toBe(false);
      expect(myProjects.some((p) => p.id === blok.id)).toBe(true);
      expect(myProjects.some((p) => p.id === plainProject.id)).toBe(true);
    } finally {
      // Child must be deleted before parent - the FK constraint forbids the reverse order.
      await deleteAllAssignmentsForProject(blok.id);
      await deleteAllAssignmentsForProject(etape.id);
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });
});

describe("removeProjectAssignment / assignEmployeeToProject", () => {
  it("preserves a removed carpenter's read access to project history but blocks logging new time", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await assignEmployeeToProject(sessionFor(owner), project.id, carpenter.id);

    await removeProjectAssignment(sessionFor(owner), project.id, carpenter.id);

    // History access is permanent - getProjectDetail's non-owner check
    // deliberately ignores removedAt.
    await expect(getProjectDetail(sessionFor(carpenter), project.id)).resolves.toMatchObject({ id: project.id });

    // Forward-looking gates exclude the removed row.
    const myProjects = await listMyProjects(sessionFor(carpenter));
    expect(myProjects.some((p) => p.id === project.id)).toBe(false);

    await expect(
      saveMyDayEntries(sessionFor(carpenter), "2026-09-08", [{ projectId: project.id, hours: 2 }])
    ).rejects.toThrow("Not authorized");
  });

  it("assignEmployeeToProject resurrects a removed row; ensureProjectAssignment never does", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await assignEmployeeToProject(sessionFor(owner), project.id, carpenter.id);
    await removeProjectAssignment(sessionFor(owner), project.id, carpenter.id);

    // The scheduling side effect must not silently restore access.
    await ensureProjectAssignment(sessionFor(owner), project.id, carpenter.id);
    let myProjects = await listMyProjects(sessionFor(carpenter));
    expect(myProjects.some((p) => p.id === project.id)).toBe(false);

    // Only the explicit action resurrects it.
    await assignEmployeeToProject(sessionFor(owner), project.id, carpenter.id);
    myProjects = await listMyProjects(sessionFor(carpenter));
    expect(myProjects.some((p) => p.id === project.id)).toBe(true);
  });

  it("scheduling a removed carpenter (createScheduleEntry) creates the shift but leaves the assignment removed", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await assignEmployeeToProject(sessionFor(owner), project.id, carpenter.id);
    await removeProjectAssignment(sessionFor(owner), project.id, carpenter.id);

    const entry = await createScheduleEntry(sessionFor(owner), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-08",
      startTime: "07:00",
      endTime: "15:00",
    });

    try {
      expect(await isAssigned(project.id, carpenter.id)).toBe(true); // the row still exists...
      const assignees = await getProjectAssignees(sessionFor(owner), project.id);
      expect(assignees.some((a) => a.id === carpenter.id)).toBe(false); // ...but is still soft-removed

      const removedPairs = await listRemovedAssignments(sessionFor(owner));
      expect(removedPairs.some((p) => p.projectId === project.id && p.userId === carpenter.id)).toBe(true);
    } finally {
      await deleteScheduleEntry(sessionFor(owner), entry.id);
    }
  });

  it("rejects a carpenter session for the owner-only mutations", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(assignEmployeeToProject(sessionFor(carpenter), project.id, carpenter.id)).rejects.toThrow("Not authorized");
    await expect(removeProjectAssignment(sessionFor(carpenter), project.id, carpenter.id)).rejects.toThrow("Not authorized");
    await expect(bulkAssignEmployeesToProject(sessionFor(carpenter), project.id, [carpenter.id])).rejects.toThrow("Not authorized");
    await expect(replaceProjectAssignment(sessionFor(carpenter), project.id, carpenter.id, carpenter.id)).rejects.toThrow(
      "Not authorized"
    );
  });
});

describe("bulkAssignEmployeesToProject / replaceProjectAssignment", () => {
  it("bulk-assigns several carpenters at once", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const a = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(a.id);
    const b = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(b.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await bulkAssignEmployeesToProject(sessionFor(owner), project.id, [a.id, b.id]);
    const assignees = await getProjectAssignees(sessionFor(owner), project.id);
    expect(assignees.map((x) => x.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("replaces one carpenter with another", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const from = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(from.id);
    const to = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(to.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await assignEmployeeToProject(sessionFor(owner), project.id, from.id);

    await replaceProjectAssignment(sessionFor(owner), project.id, from.id, to.id);

    const assignees = await getProjectAssignees(sessionFor(owner), project.id);
    expect(assignees.some((x) => x.id === from.id)).toBe(false);
    expect(assignees.some((x) => x.id === to.id)).toBe(true);
  });
});

describe("listProjectAssigneesForManagement", () => {
  it("includes soft-removed rows, unlike getProjectAssignees", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await assignEmployeeToProject(sessionFor(owner), project.id, carpenter.id);
    await removeProjectAssignment(sessionFor(owner), project.id, carpenter.id);

    const managed = await listProjectAssigneesForManagement(sessionFor(owner), project.id);
    expect(managed.find((m) => m.id === carpenter.id)?.removedAt).not.toBeNull();

    const current = await getProjectAssignees(sessionFor(owner), project.id);
    expect(current.some((c) => c.id === carpenter.id)).toBe(false);
  });
});

describe("setCarpenterArchived / listCarpenters", () => {
  it("excludes an archived carpenter by default but includes them with includeArchived", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await setCarpenterArchived(sessionFor(owner), carpenter.id, true);

    const activeOnly = await listCarpenters(sessionFor(owner));
    expect(activeOnly.some((c) => c.id === carpenter.id)).toBe(false);

    const withArchived = await listCarpenters(sessionFor(owner), { includeArchived: true });
    const found = withArchived.find((c) => c.id === carpenter.id);
    expect(found?.archivedAt).not.toBeNull();

    await setCarpenterArchived(sessionFor(owner), carpenter.id, false);
    const restored = await listCarpenters(sessionFor(owner));
    expect(restored.some((c) => c.id === carpenter.id)).toBe(true);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(setCarpenterArchived(sessionFor(carpenter), carpenter.id, true)).rejects.toThrow("Not authorized");
  });
});

