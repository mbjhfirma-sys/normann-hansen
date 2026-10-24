import { describe, it, expect, afterEach } from "vitest";
import { db } from "@/db";
import { projectAssignments, extraWorkCases, timeEntries } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { createProject } from "./projects";
import {
  createExtraWorkCase,
  listExtraWorkCasesForProject,
  listMyOpenExtraWorkCases,
  updateExtraWorkCaseStatus,
  canLogExtraWork,
  getExtraWorkCaseHoursTotals,
} from "./extra-work";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  const userIds = cleanupUsers.splice(0);
  const projectIds = cleanupProjects.splice(0);
  await Promise.all(projectIds.map(deleteTestProject));
  await Promise.all(userIds.map(deleteTestUser));
});

function sessionFor(user: { id: number; role: "owner" | "carpenter" }): AppSession {
  return { user: { id: user.id, role: user.role } };
}

describe("createExtraWorkCase", () => {
  it("lets the owner create one, rejects a carpenter, and rejects a blank title", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const created = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Flyt døråbning" });
    expect(created.title).toBe("Flyt døråbning");
    expect(created.status).toBe("open");

    await expect(
      createExtraWorkCase(sessionFor(carpenter), { projectId: project.id, title: "X" })
    ).rejects.toThrow("Not authorized");
    await expect(
      createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "   " })
    ).rejects.toThrow("Titel er påkrævet");

    await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
  });
});

describe("listExtraWorkCasesForProject", () => {
  it("returns cases from anywhere in the same project tree (top project, its Etape, and its Blok)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });
    const unrelated = await createTestProject({ name: "Unrelated" });
    cleanupProjects.push(unrelated.id);

    const onTop = await createExtraWorkCase(sessionFor(owner), { projectId: top.id, title: "On top" });
    const onBlok = await createExtraWorkCase(sessionFor(owner), { projectId: blok.id, title: "On blok" });
    const onUnrelated = await createExtraWorkCase(sessionFor(owner), { projectId: unrelated.id, title: "On unrelated" });

    try {
      const fromTop = await listExtraWorkCasesForProject(sessionFor(owner), top.id);
      expect(fromTop.some((c) => c.id === onTop.id)).toBe(true);
      expect(fromTop.some((c) => c.id === onBlok.id)).toBe(true);
      expect(fromTop.some((c) => c.id === onUnrelated.id)).toBe(false);

      // Asking from the Blok's own level reaches the same tree, including the case on the top project.
      const fromBlok = await listExtraWorkCasesForProject(sessionFor(owner), blok.id);
      expect(fromBlok.some((c) => c.id === onTop.id)).toBe(true);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, onTop.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, onBlok.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, onUnrelated.id));
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });
});

describe("listMyOpenExtraWorkCases / canLogExtraWork", () => {
  it("only surfaces open cases from projects the carpenter is assigned to, anywhere in that tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape A", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });
    const unrelated = await createTestProject({ name: "Unrelated" });
    cleanupProjects.push(unrelated.id);

    // Assigned to the Blok specifically, not the top project directly.
    await db.insert(projectAssignments).values({ projectId: blok.id, userId: carpenter.id });

    const openOnTop = await createExtraWorkCase(sessionFor(owner), { projectId: top.id, title: "Open on top" });
    const completedOnTop = await createExtraWorkCase(sessionFor(owner), { projectId: top.id, title: "Completed on top" });
    await updateExtraWorkCaseStatus(sessionFor(owner), completedOnTop.id, "completed");
    const openOnUnrelated = await createExtraWorkCase(sessionFor(owner), { projectId: unrelated.id, title: "Open elsewhere" });

    try {
      expect(await canLogExtraWork(carpenter.id, top.id)).toBe(true);
      expect(await canLogExtraWork(carpenter.id, unrelated.id)).toBe(false);

      const mine = await listMyOpenExtraWorkCases(sessionFor(carpenter));
      expect(mine.some((c) => c.id === openOnTop.id)).toBe(true);
      expect(mine.some((c) => c.id === completedOnTop.id)).toBe(false);
      expect(mine.some((c) => c.id === openOnUnrelated.id)).toBe(false);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, openOnTop.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, completedOnTop.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, openOnUnrelated.id));
      await db.delete(projectAssignments).where(eq(projectAssignments.projectId, blok.id));
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  }, 15000);
});

describe("updateExtraWorkCaseStatus", () => {
  it("lets the owner toggle status and throws for an unknown case", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const created = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Case" });
    try {
      const completed = await updateExtraWorkCaseStatus(sessionFor(owner), created.id, "completed");
      expect(completed.status).toBe("completed");

      await expect(updateExtraWorkCaseStatus(sessionFor(owner), 999999, "open")).rejects.toThrow("Ekstraopgave findes ikke");
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
    }
  });
});

describe("getExtraWorkCaseHoursTotals", () => {
  it("sums logged minutes per case across multiple entries and carpenters, and returns 0/absent for one with none", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const caseWithHours = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Opretning af tagflade" });
    const caseWithoutHours = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Flyt døråbning" });

    try {
      await db.insert(timeEntries).values([
        {
          userId: carpenterA.id,
          projectId: project.id,
          extraWorkCaseId: caseWithHours.id,
          type: "work",
          startedAt: new Date("2026-10-20T07:00:00Z"),
          endedAt: new Date("2026-10-20T10:00:00Z"),
          bonusEligible: false,
        },
        {
          userId: carpenterB.id,
          projectId: project.id,
          extraWorkCaseId: caseWithHours.id,
          type: "work",
          startedAt: new Date("2026-10-21T07:00:00Z"),
          endedAt: new Date("2026-10-21T08:30:00Z"),
          bonusEligible: false,
        },
      ]);

      const totals = await getExtraWorkCaseHoursTotals(sessionFor(owner), [caseWithHours.id, caseWithoutHours.id]);
      expect(totals.get(caseWithHours.id)).toBe(270);
      expect(totals.get(caseWithoutHours.id)).toBeUndefined();
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.extraWorkCaseId, caseWithHours.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, caseWithHours.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, caseWithoutHours.id));
    }
  });

  it("returns an empty map for an empty id list without querying", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const totals = await getExtraWorkCaseHoursTotals(sessionFor(owner), []);
    expect(totals.size).toBe(0);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(getExtraWorkCaseHoursTotals(sessionFor(carpenter), [1])).rejects.toThrow("Not authorized");
  });
});
