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
import {
  projects,
  projectAssignments,
  tasks,
  timeEntries,
  projectPhotos,
  projectDocuments,
  projectNotes,
  extraWorkCases,
  extraWorkCaseTags,
} from "@/db/schema";
import { db } from "@/db";
import {
  listProjects,
  createProject,
  getProjectAssignees,
  getProjectDepth,
  getProjectDetail,
  getProjectOwnHoursSplit,
  getProjectTimeTargetSplit,
  getProjectPhaseSummaries,
  getBlokHoursSummaries,
  listMyProjects,
  getProjectsOverview,
  getProjectActivity,
  updateProjectStatus,
  updateProject,
  updateProjectTarget,
  deleteProject,
} from "./projects";
import { createExtraWorkCase } from "./extra-work";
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

  it("allows exactly two levels (Etape under a project, Blok under an Etape) and inherits the address when none is given", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject({ address: "Hovedgade 1" });
    cleanupProjects.push(top.id);

    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id, address: "Hovedgade 1B" });

    try {
      expect(etape.address).toBe("Hovedgade 1");
      expect(blok.address).toBe("Hovedgade 1B");
    } finally {
      // Deepest first: a parent can't be deleted while a child still points at
      // it via parentProjectId, and cleanupProjects' afterEach runs in
      // parallel, so these two must not go through it. In a finally, so a
      // failed assertion above still doesn't orphan them and break top's own
      // cleanup.
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("refuses a third level (a project under a Blok)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });

    try {
      await expect(
        createProject(sessionFor(owner), { name: "Too Deep", parentProjectId: blok.id })
      ).rejects.toThrow("Kan ikke oprette endnu et niveau under en blok");
    } finally {
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("rejects a top-level project with no address", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(createProject(sessionFor(owner), { name: "No Address" })).rejects.toThrow("Adresse er påkrævet");
  });
});

describe("getProjectDepth", () => {
  it("reports 0 for a top-level project, 1 for an Etape, 2 for a Blok", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });

    try {
      expect(await getProjectDepth(sessionFor(owner), top.id)).toBe(0);
      expect(await getProjectDepth(sessionFor(owner), etape.id)).toBe(1);
      expect(await getProjectDepth(sessionFor(owner), blok.id)).toBe(2);
    } finally {
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });
});

describe("getProjectDetail", () => {
  it("lets a carpenter assigned only to a Blok also view its parent Etape and grandparent Project (not just the Blok itself)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject({ name: "Søndervænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    const blok5 = await createProject(sessionFor(owner), { name: "Blok 5", parentProjectId: etape.id });
    // Matches how real scheduling assigns a carpenter: only to the specific
    // leaf (schedulable) project they're booked onto.
    await db.insert(projectAssignments).values({ projectId: blok5.id, userId: carpenter.id });

    try {
      await expect(getProjectDetail(sessionFor(carpenter), blok5.id)).resolves.toMatchObject({ name: "Blok 5" });
      await expect(getProjectDetail(sessionFor(carpenter), etape.id)).resolves.toMatchObject({ name: "Etape 1" });
      await expect(getProjectDetail(sessionFor(carpenter), top.id)).resolves.toMatchObject({ name: "Søndervænget" });
    } finally {
      await deleteAllAssignmentsForProject(blok5.id);
      await deleteTestProject(blok5.id);
      await deleteTestProject(etape.id);
    }
  });

  it("does not let that same carpenter view an unrelated sibling Blok under the same Etape", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    const blok5 = await createProject(sessionFor(owner), { name: "Blok 5", parentProjectId: etape.id });
    const blok1 = await createProject(sessionFor(owner), { name: "Blok 1", parentProjectId: etape.id });
    await db.insert(projectAssignments).values({ projectId: blok5.id, userId: carpenter.id });

    try {
      await expect(getProjectDetail(sessionFor(carpenter), blok1.id)).rejects.toThrow("Not authorized");
    } finally {
      await deleteAllAssignmentsForProject(blok5.id);
      await deleteTestProject(blok5.id);
      await deleteTestProject(blok1.id);
      await deleteTestProject(etape.id);
    }
  });

  it("still rejects a carpenter with no assignment anywhere in the tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });

    try {
      await expect(getProjectDetail(sessionFor(carpenter), etape.id)).rejects.toThrow("Not authorized");
      await expect(getProjectDetail(sessionFor(carpenter), top.id)).rejects.toThrow("Not authorized");
    } finally {
      await deleteTestProject(etape.id);
    }
  });

  it("still lets an owner view anything regardless of assignment", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getProjectDetail(sessionFor(owner), project.id)).resolves.toMatchObject({ id: project.id });
  });
});

describe("getProjectPhaseSummaries / getBlokHoursSummaries", () => {
  it("rolls a Blok's hours up into its Etape, split by production vs extra-work", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: blok.id, title: "Ekstra" });

    const [production] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: blok.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T11:00:00Z"),
        bonusEligible: true,
      })
      .returning();
    const [extra] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: blok.id,
        type: "work",
        startedAt: new Date("2026-09-08T11:00:00Z"),
        endedAt: new Date("2026-09-08T12:00:00Z"),
        extraWorkCaseId: workCase.id,
        bonusEligible: false,
      })
      .returning();

    try {
      const phases = await getProjectPhaseSummaries(sessionFor(owner), top.id);
      const etapeRow = phases.find((p) => p.id === etape.id)!;
      expect(etapeRow.productionMinutes).toBe(240);
      expect(etapeRow.extraMinutes).toBe(60);
      expect(etapeRow.totalMinutes).toBe(300);

      const bloks = await getBlokHoursSummaries(sessionFor(owner), etape.id);
      const blokRow = bloks.find((b) => b.id === blok.id)!;
      expect(blokRow.productionMinutes).toBe(240);
      expect(blokRow.extraMinutes).toBe(60);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, production.id));
      await db.delete(timeEntries).where(eq(timeEntries.id, extra.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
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

  it("counts an entry started just after Copenhagen midnight on the week's first day, even though that instant is still the previous day in UTC", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Midnight Boundary Project" });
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

    try {
      const rows = await getProjectsOverview(sessionFor(owner), weekStart);
      const row = rows.find((r) => r.id === project.id)!;
      expect(row.weekMinutes).toBe(30);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
    }
  });

  it("rolls a Blok's hours all the way up into its top-level project's total (not just its direct Etape)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject({ name: "Deep Project" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });

    const weekStart = "2026-09-07";
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: blok.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T09:00:00Z"),
      })
      .returning();

    try {
      const rows = await getProjectsOverview(sessionFor(owner), weekStart);
      const topRow = rows.find((r) => r.id === top.id)!;
      expect(topRow.weekMinutes).toBe(120);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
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

describe("updateProject", () => {
  it("lets the owner change name, address, description and dates, rejects a carpenter, and rejects an unknown project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Old Name", address: "Old Address 1" });
    cleanupProjects.push(project.id);

    const updated = await updateProject(sessionFor(owner), project.id, {
      name: "New Name",
      address: "New Address 2",
      description: "New description",
      startDate: "2026-01-01",
      endDate: "2026-06-30",
    });
    expect(updated.name).toBe("New Name");
    expect(updated.address).toBe("New Address 2");
    expect(updated.description).toBe("New description");
    expect(updated.startDate).toBe("2026-01-01");
    expect(updated.endDate).toBe("2026-06-30");

    await expect(
      updateProject(sessionFor(carpenter), project.id, { name: "Hacked", address: "Nope" })
    ).rejects.toThrow("Not authorized");
    await expect(
      updateProject(sessionFor(owner), 999999, { name: "Nope", address: "Nope" })
    ).rejects.toThrow("Project not found");
    await expect(
      updateProject(sessionFor(owner), project.id, { name: "New Name", address: "" })
    ).rejects.toThrow("Adresse er påkrævet");
  });
});

describe("updateProjectTarget", () => {
  it("lets the owner set a target and read it back via getProjectOwnHoursSplit, and clear it again", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const updated = await updateProjectTarget(sessionFor(owner), project.id, 12000);
    expect(updated.targetMinutes).toBe(12000);

    const split = await getProjectOwnHoursSplit(sessionFor(owner), project.id);
    expect(split.targetMinutes).toBe(12000);

    const cleared = await updateProjectTarget(sessionFor(owner), project.id, null);
    expect(cleared.targetMinutes).toBeNull();
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(updateProjectTarget(sessionFor(carpenter), project.id, 12000)).rejects.toThrow("Not authorized");
  });

  it("is visible to an assigned carpenter's own read, matching the owner's real database value", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });

    await updateProjectTarget(sessionFor(owner), project.id, 12000);

    const ownerView = await getProjectOwnHoursSplit(sessionFor(owner), project.id);
    const carpenterView = await getProjectOwnHoursSplit(sessionFor(carpenter), project.id);
    expect(carpenterView.targetMinutes).toBe(ownerView.targetMinutes);
  });

  it("rejects an unassigned carpenter's read", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await updateProjectTarget(sessionFor(owner), project.id, 12000);

    await expect(getProjectOwnHoursSplit(sessionFor(carpenter), project.id)).rejects.toThrow("Not authorized");
  });

  it("has no target by default (null), and surfaces on phase/blok summaries once set", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });

    const defaultSplit = await getProjectOwnHoursSplit(sessionFor(owner), etape.id);
    expect(defaultSplit.targetMinutes).toBeNull();

    await updateProjectTarget(sessionFor(owner), etape.id, 6000);
    const phases = await getProjectPhaseSummaries(sessionFor(owner), top.id);
    const etapeRow = phases.find((p) => p.id === etape.id)!;
    expect(etapeRow.targetMinutes).toBe(6000);

    await deleteTestProject(etape.id);
  });
});

describe("getProjectTimeTargetSplit", () => {
  it("rolls descendant hours up into a target set on a non-leaf Project or Etape (getProjectOwnHoursSplit alone would wrongly read zero)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });

    // All real work is logged on the leaf Blok - carpenters can only ever be
    // assigned/scheduled onto a schedulable (leaf) project, never a parent.
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: blok.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T11:00:00Z"), // 4h = 240 minutes
        bonusEligible: true,
      })
      .returning();

    await updateProjectTarget(sessionFor(owner), top.id, 10 * 60);
    await updateProjectTarget(sessionFor(owner), etape.id, 10 * 60);

    try {
      // The bug this guards: getProjectOwnHoursSplit only looks at the
      // node's own time_entries row and would report 0 here even though
      // 240 real minutes are logged two levels down.
      const topOwnOnly = await getProjectOwnHoursSplit(sessionFor(owner), top.id);
      expect(topOwnOnly.productionMinutes).toBe(0);

      const topRolledUp = await getProjectTimeTargetSplit(sessionFor(owner), top.id);
      expect(topRolledUp.productionMinutes).toBe(240);
      expect(topRolledUp.targetMinutes).toBe(10 * 60);

      const etapeRolledUp = await getProjectTimeTargetSplit(sessionFor(owner), etape.id);
      expect(etapeRolledUp.productionMinutes).toBe(240);

      const blokRolledUp = await getProjectTimeTargetSplit(sessionFor(owner), blok.id);
      expect(blokRolledUp.productionMinutes).toBe(240);
      expect(blokRolledUp.targetMinutes).toBeNull();
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("matches getProjectOwnHoursSplit on a leaf project (no descendants to roll up)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await updateProjectTarget(sessionFor(owner), project.id, 5 * 60);
    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T09:00:00Z"),
        bonusEligible: true,
      })
      .returning();

    try {
      const ownOnly = await getProjectOwnHoursSplit(sessionFor(owner), project.id);
      const rolledUp = await getProjectTimeTargetSplit(sessionFor(owner), project.id);
      expect(rolledUp).toEqual(ownOnly);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
    }
  });

  it("is visible identically to an assigned carpenter, against real database values", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    await db.insert(projectAssignments).values({ projectId: etape.id, userId: carpenter.id });
    await updateProjectTarget(sessionFor(owner), etape.id, 8 * 60);

    try {
      const ownerView = await getProjectTimeTargetSplit(sessionFor(owner), etape.id);
      const carpenterView = await getProjectTimeTargetSplit(sessionFor(carpenter), etape.id);
      expect(carpenterView).toEqual(ownerView);
    } finally {
      await deleteAllAssignmentsForProject(etape.id);
      await deleteTestProject(etape.id);
    }
  });

  it("rejects an unassigned carpenter", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getProjectTimeTargetSplit(sessionFor(carpenter), project.id)).rejects.toThrow("Not authorized");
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

    await expect(deleteProject(sessionFor(owner), parent.id)).rejects.toThrow("blokke");

    await deleteTestProject(phase.id);
  });

  it("deletes extra-work case tags pointing at the project being deleted, without touching the case or its primary project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const primary = await createTestProject();
    cleanupProjects.push(primary.id);
    const taggedAway = await createTestProject();

    const extraCase = await createExtraWorkCase(sessionFor(owner), {
      projectId: primary.id,
      title: "Spans into the project being deleted",
      tagProjectIds: [taggedAway.id],
    });

    try {
      await deleteProject(sessionFor(owner), taggedAway.id);

      expect(await db.select().from(projects).where(eq(projects.id, taggedAway.id))).toHaveLength(0);
      expect(await db.select().from(extraWorkCaseTags).where(eq(extraWorkCaseTags.extraWorkCaseId, extraCase.id))).toHaveLength(0);
      expect(await db.select().from(extraWorkCases).where(eq(extraWorkCases.id, extraCase.id))).toHaveLength(1);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, extraCase.id));
    }
  });
});
