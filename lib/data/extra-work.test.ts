import { describe, it, expect, afterEach } from "vitest";
import { db } from "@/db";
import { projectAssignments, extraWorkCases, extraWorkCaseTags, timeEntries } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { createProject, getProjectOwnHoursSplit } from "./projects";
import {
  createExtraWorkCase,
  listExtraWorkCasesForProject,
  listMyOpenExtraWorkCases,
  updateExtraWorkCaseStatus,
  updateExtraWorkCaseLocation,
  getExtraWorkLocationOptions,
  canLogExtraWork,
  getExtraWorkCaseHoursTotals,
  getExtraWorkCaseTagsByCaseIds,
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

describe("createExtraWorkCase tagging", () => {
  it("tags the case to each distinct secondary project, excluding the primary and duplicates", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: top.id });

    const created = await createExtraWorkCase(sessionFor(owner), {
      projectId: blokA.id,
      title: "BLOK A & B, Opretning af tagfod",
      tagProjectIds: [blokB.id, blokA.id, blokB.id],
    });

    try {
      const tags = await db.select().from(extraWorkCaseTags).where(eq(extraWorkCaseTags.extraWorkCaseId, created.id));
      expect(tags.map((t) => t.projectId)).toEqual([blokB.id]);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
    }
  });

  it("leaves no orphaned case row if a tag references a project that doesn't exist (case insert and tag insert are atomic)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const title = "Should not be left behind";
    const nonExistentProjectId = 999_999_999;

    await expect(
      createExtraWorkCase(sessionFor(owner), { projectId: project.id, title, tagProjectIds: [nonExistentProjectId] })
    ).rejects.toThrow();

    const orphaned = await db.select().from(extraWorkCases).where(eq(extraWorkCases.title, title));
    expect(orphaned).toHaveLength(0);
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

  it("also surfaces a case tagged (not primary) to a node in the viewed tree, exactly once even when both its primary and a tag fall inside that same tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: top.id });
    const otherTop = await createTestProject({ name: "Other tree" });
    cleanupProjects.push(otherTop.id);

    // Primary and tag both inside `top`'s own tree - must not be double-listed there.
    const spansOwnTree = await createExtraWorkCase(sessionFor(owner), {
      projectId: blokA.id,
      title: "BLOK A & B",
      tagProjectIds: [blokB.id],
    });
    // Primary lives in a completely different tree, tagged into `top`'s tree.
    const taggedFromElsewhere = await createExtraWorkCase(sessionFor(owner), {
      projectId: otherTop.id,
      title: "Tagged in from elsewhere",
      tagProjectIds: [blokB.id],
    });

    try {
      const fromTop = await listExtraWorkCasesForProject(sessionFor(owner), top.id);
      expect(fromTop.filter((c) => c.id === spansOwnTree.id)).toHaveLength(1);
      expect(fromTop.filter((c) => c.id === taggedFromElsewhere.id)).toHaveLength(1);

      const fromBlokB = await listExtraWorkCasesForProject(sessionFor(owner), blokB.id);
      expect(fromBlokB.some((c) => c.id === taggedFromElsewhere.id)).toBe(true);

      const fromOtherTop = await listExtraWorkCasesForProject(sessionFor(owner), otherTop.id);
      expect(fromOtherTop.some((c) => c.id === spansOwnTree.id)).toBe(false);
    } finally {
      await db.delete(extraWorkCases).where(inArray(extraWorkCases.id, [spansOwnTree.id, taggedFromElsewhere.id]));
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
    }
  });
});

describe("getExtraWorkLocationOptions", () => {
  it("returns the tree's top node and its direct Bloks, resolved from any node in that tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject({ name: "Etape 1" });
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: top.id });

    try {
      const fromTop = await getExtraWorkLocationOptions(sessionFor(owner), top.id);
      expect(fromTop.topId).toBe(top.id);
      expect(fromTop.topName).toBe("Etape 1");
      expect(fromTop.bloks.map((b) => b.id).sort()).toEqual([blokA.id, blokB.id].sort());

      const fromBlokA = await getExtraWorkLocationOptions(sessionFor(owner), blokA.id);
      expect(fromBlokA.topId).toBe(top.id);
      expect(fromBlokA.bloks.map((b) => b.id).sort()).toEqual([blokA.id, blokB.id].sort());
    } finally {
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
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

describe("updateExtraWorkCaseLocation", () => {
  it("moves the case's primary project, cascades its time entries, and replaces its tags", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: top.id });
    const blokC = await createProject(sessionFor(owner), { name: "Blok C", parentProjectId: top.id });

    // Mis-attached at the top level, exactly the bug this function fixes.
    const created = await createExtraWorkCase(sessionFor(owner), { projectId: top.id, title: "BLOK A, Opretning" });
    await db.insert(timeEntries).values({
      userId: carpenter.id,
      projectId: top.id,
      extraWorkCaseId: created.id,
      type: "work",
      startedAt: new Date("2026-10-20T07:00:00Z"),
      endedAt: new Date("2026-10-20T10:00:00Z"),
      bonusEligible: false,
    });

    try {
      const updated = await updateExtraWorkCaseLocation(sessionFor(owner), created.id, blokA.id, [blokB.id]);
      expect(updated.projectId).toBe(blokA.id);

      const entries = await db.select().from(timeEntries).where(eq(timeEntries.extraWorkCaseId, created.id));
      expect(entries).toHaveLength(1);
      expect(entries[0].projectId).toBe(blokA.id);

      const tags = await db.select().from(extraWorkCaseTags).where(eq(extraWorkCaseTags.extraWorkCaseId, created.id));
      expect(tags.map((t) => t.projectId)).toEqual([blokB.id]);

      // Moving again replaces the tag set rather than accumulating it, and drops a tag equal to the new primary.
      await updateExtraWorkCaseLocation(sessionFor(owner), created.id, blokB.id, [blokA.id, blokB.id, blokC.id]);
      const tagsAfterSecondMove = await db
        .select()
        .from(extraWorkCaseTags)
        .where(eq(extraWorkCaseTags.extraWorkCaseId, created.id));
      expect(tagsAfterSecondMove.map((t) => t.projectId).sort()).toEqual([blokA.id, blokC.id].sort());
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.extraWorkCaseId, created.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
      await deleteTestProject(blokC.id);
    }
  });

  it("rejects a carpenter, and throws for an unknown case or an unknown target project", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const other = await createTestProject();
    cleanupProjects.push(other.id);

    const created = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Case" });
    try {
      await expect(updateExtraWorkCaseLocation(sessionFor(carpenter), created.id, other.id, [])).rejects.toThrow(
        "Not authorized"
      );
      await expect(updateExtraWorkCaseLocation(sessionFor(owner), 999999, other.id, [])).rejects.toThrow(
        "Ekstraopgave findes ikke"
      );
      await expect(updateExtraWorkCaseLocation(sessionFor(owner), created.id, 999999, [])).rejects.toThrow(
        "Projekt findes ikke"
      );
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
    }
  });

  it("moves a case's own-level extra-work hours from the old project to the new one (the mis-attachment bug itself)", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });

    // Created at the top/Etape level by mistake - the exact real-world bug.
    const created = await createExtraWorkCase(sessionFor(owner), { projectId: top.id, title: "BLOK A, Opretning" });
    await db.insert(timeEntries).values({
      userId: carpenter.id,
      projectId: top.id,
      extraWorkCaseId: created.id,
      type: "work",
      startedAt: new Date("2026-10-20T07:00:00Z"),
      endedAt: new Date("2026-10-20T10:00:00Z"),
      bonusEligible: false,
    });

    try {
      const topBefore = await getProjectOwnHoursSplit(sessionFor(owner), top.id);
      const blokABefore = await getProjectOwnHoursSplit(sessionFor(owner), blokA.id);
      expect(topBefore.extraMinutes).toBe(180);
      expect(blokABefore.extraMinutes).toBe(0);

      await updateExtraWorkCaseLocation(sessionFor(owner), created.id, blokA.id, []);

      const topAfter = await getProjectOwnHoursSplit(sessionFor(owner), top.id);
      const blokAAfter = await getProjectOwnHoursSplit(sessionFor(owner), blokA.id);
      expect(topAfter.extraMinutes).toBe(0);
      expect(blokAAfter.extraMinutes).toBe(180);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.extraWorkCaseId, created.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, created.id));
      await deleteTestProject(blokA.id);
    }
  });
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

describe("getExtraWorkCaseTagsByCaseIds", () => {
  it("returns each case's secondary tag project ids, and an empty array for one with none", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject();
    cleanupProjects.push(top.id);
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: top.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: top.id });

    const tagged = await createExtraWorkCase(sessionFor(owner), {
      projectId: blokA.id,
      title: "BLOK A & B",
      tagProjectIds: [blokB.id],
    });
    const untagged = await createExtraWorkCase(sessionFor(owner), { projectId: blokA.id, title: "Solo" });

    try {
      const result = await getExtraWorkCaseTagsByCaseIds(sessionFor(owner), [tagged.id, untagged.id]);
      expect(result.get(tagged.id)).toEqual([blokB.id]);
      expect(result.get(untagged.id) ?? []).toEqual([]);
    } finally {
      await db.delete(extraWorkCases).where(inArray(extraWorkCases.id, [tagged.id, untagged.id]));
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
    }
  });

  it("returns an empty map for an empty id list without querying", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const result = await getExtraWorkCaseTagsByCaseIds(sessionFor(owner), []);
    expect(result.size).toBe(0);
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
