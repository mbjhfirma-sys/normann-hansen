import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { timeEntries, projectAssignments, extraWorkCases } from "@/db/schema";
import { db } from "@/db";
import {
  createProject,
  getProjectHoursTree,
  getProjectHoursDetail,
  getHistoricalHoursComparison,
  listAllProjectNodesForComparison,
  updateProjectTarget,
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

async function insertEntry(opts: {
  userId: number;
  projectId: number;
  startedAt: string;
  endedAt: string;
  extraWorkCaseId?: number;
  bonusEligible?: boolean;
}) {
  const [entry] = await db
    .insert(timeEntries)
    .values({
      userId: opts.userId,
      projectId: opts.projectId,
      type: "work",
      startedAt: new Date(opts.startedAt),
      endedAt: new Date(opts.endedAt),
      extraWorkCaseId: opts.extraWorkCaseId,
      bonusEligible: opts.bonusEligible ?? opts.extraWorkCaseId == null,
    })
    .returning();
  return entry;
}

async function deleteEntries(ids: number[]) {
  await Promise.all(ids.map((id) => db.delete(timeEntries).where(eq(timeEntries.id, id))));
}

describe("getProjectHoursTree", () => {
  it("rolls Blok hours up into Etape and Project without double-counting, keeping each node's own minutes separate", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject({ name: "Søndervænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    const blokA = await createProject(sessionFor(owner), { name: "Blok A", parentProjectId: etape.id });
    const blokB = await createProject(sessionFor(owner), { name: "Blok B", parentProjectId: etape.id });

    const entryA = await insertEntry({ userId: carpenter.id, projectId: blokA.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:00:00Z" }); // 60 min
    const entryB = await insertEntry({ userId: carpenter.id, projectId: blokB.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:30:00Z" }); // 90 min
    const entryEtape = await insertEntry({ userId: carpenter.id, projectId: etape.id, startedAt: "2026-09-08T09:00:00Z", endedAt: "2026-09-08T09:30:00Z" }); // 30 min, logged directly on the Etape

    try {
      const tree = await getProjectHoursTree(sessionFor(owner), top.id);

      const etapeNode = tree.children.find((c) => c.id === etape.id)!;
      const blokANode = etapeNode.children.find((c) => c.id === blokA.id)!;
      const blokBNode = etapeNode.children.find((c) => c.id === blokB.id)!;

      expect(blokANode.own.totalMinutes).toBe(60);
      expect(blokANode.rollup.totalMinutes).toBe(60);
      expect(blokBNode.own.totalMinutes).toBe(90);

      // The regression this guards: Etape's own 30 minutes plus both Bloks'
      // 150 minutes must appear exactly once each in the rollup - not summed
      // twice, and not dropped.
      expect(etapeNode.own.totalMinutes).toBe(30);
      expect(etapeNode.rollup.totalMinutes).toBe(180);

      expect(tree.own.totalMinutes).toBe(0);
      expect(tree.rollup.totalMinutes).toBe(180);
    } finally {
      await deleteEntries([entryA.id, entryB.id, entryEtape.id]);
      await deleteTestProject(blokA.id);
      await deleteTestProject(blokB.id);
      await deleteTestProject(etape.id);
    }
  });

  it("splits production vs extra-work minutes per node", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const workCase = await createExtraWorkCase(sessionFor(owner), { projectId: project.id, title: "Ekstra" });

    const entry1 = await insertEntry({ userId: carpenter.id, projectId: project.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T09:00:00Z" });
    const entry2 = await insertEntry({
      userId: carpenter.id,
      projectId: project.id,
      startedAt: "2026-09-08T09:00:00Z",
      endedAt: "2026-09-08T09:30:00Z",
      extraWorkCaseId: workCase.id,
    });

    try {
      const tree = await getProjectHoursTree(sessionFor(owner), project.id);
      expect(tree.own.productionMinutes).toBe(120);
      expect(tree.own.extraMinutes).toBe(30);
      expect(tree.own.totalMinutes).toBe(150);
    } finally {
      await deleteEntries([entry1.id, entry2.id]);
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("filters by employee, date range, and work type", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenterB.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const e1 = await insertEntry({ userId: carpenterA.id, projectId: project.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:00:00Z" }); // 60 min, A, in-range
    const e2 = await insertEntry({ userId: carpenterB.id, projectId: project.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:00:00Z" }); // 60 min, B
    const e3 = await insertEntry({ userId: carpenterA.id, projectId: project.id, startedAt: "2026-09-20T07:00:00Z", endedAt: "2026-09-20T08:00:00Z" }); // 60 min, A, out-of-range

    try {
      const byEmployee = await getProjectHoursTree(sessionFor(owner), project.id, { employeeId: carpenterA.id });
      expect(byEmployee.own.totalMinutes).toBe(120);

      const byRange = await getProjectHoursTree(sessionFor(owner), project.id, { from: "2026-09-08", to: "2026-09-08" });
      expect(byRange.own.totalMinutes).toBe(120);

      const production = await getProjectHoursTree(sessionFor(owner), project.id, { workType: "production" });
      expect(production.own.totalMinutes).toBe(180);
      const extra = await getProjectHoursTree(sessionFor(owner), project.id, { workType: "extra" });
      expect(extra.own.totalMinutes).toBe(0);
    } finally {
      await deleteEntries([e1.id, e2.id, e3.id]);
    }
  });

  it("rejects an unassigned carpenter and allows an assigned one", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getProjectHoursTree(sessionFor(carpenter), project.id)).rejects.toThrow("Not authorized");

    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    await expect(getProjectHoursTree(sessionFor(carpenter), project.id)).resolves.toMatchObject({ id: project.id });
  });
});

describe("getProjectHoursDetail", () => {
  it("returns flat per-employee, per-date rows for exactly one node", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const entry = await insertEntry({ userId: carpenter.id, projectId: project.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T11:00:00Z" });

    try {
      const entries = await getProjectHoursDetail(sessionFor(owner), project.id);
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({ userId: carpenter.id, minutes: 240, workType: "production" });
    } finally {
      await deleteEntries([entry.id]);
    }
  });

  it("does not include a sibling project's entries", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const projectA = await createTestProject({ name: "Project A" });
    cleanupProjects.push(projectA.id);
    const projectB = await createTestProject({ name: "Project B" });
    cleanupProjects.push(projectB.id);

    const entry = await insertEntry({ userId: carpenter.id, projectId: projectB.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:00:00Z" });

    try {
      const entries = await getProjectHoursDetail(sessionFor(owner), projectA.id);
      expect(entries).toHaveLength(0);
    } finally {
      await deleteEntries([entry.id]);
    }
  });
});

describe("getHistoricalHoursComparison", () => {
  it("returns each requested node's own hours only, never rolled up", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject({ name: "Vestervænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    await updateProjectTarget(sessionFor(owner), etape.id, 120);

    const entryTop = await insertEntry({ userId: carpenter.id, projectId: top.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:00:00Z" }); // 60 min on top
    const entryEtape = await insertEntry({ userId: carpenter.id, projectId: etape.id, startedAt: "2026-09-08T07:00:00Z", endedAt: "2026-09-08T08:30:00Z" }); // 90 min on etape

    try {
      const rows = await getHistoricalHoursComparison(sessionFor(owner), [top.id, etape.id]);
      const topRow = rows.find((r) => r.projectId === top.id)!;
      const etapeRow = rows.find((r) => r.projectId === etape.id)!;

      expect(topRow.totalMinutes).toBe(60);
      expect(etapeRow.totalMinutes).toBe(90);
      expect(etapeRow.targetMinutes).toBe(120);
      expect(etapeRow.breadcrumb).toBe("Vestervænget › Etape 1");
    } finally {
      await deleteEntries([entryTop.id, entryEtape.id]);
      await deleteTestProject(etape.id);
    }
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getHistoricalHoursComparison(sessionFor(carpenter), [project.id])).rejects.toThrow("Not authorized");
  });

  it("returns an empty array for an empty selection", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    expect(await getHistoricalHoursComparison(sessionFor(owner), [])).toEqual([]);
  });
});

describe("listAllProjectNodesForComparison", () => {
  it("reports breadcrumb and depth for every tree level", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const top = await createTestProject({ name: "Nørrevænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(sessionFor(owner), { name: "Etape 1", parentProjectId: top.id });
    const blok = await createProject(sessionFor(owner), { name: "Hus 1", parentProjectId: etape.id });

    try {
      const nodes = await listAllProjectNodesForComparison(sessionFor(owner));
      expect(nodes.find((n) => n.id === top.id)).toMatchObject({ breadcrumb: "Nørrevænget", depth: 0 });
      expect(nodes.find((n) => n.id === etape.id)).toMatchObject({ breadcrumb: "Nørrevænget › Etape 1", depth: 1 });
      expect(nodes.find((n) => n.id === blok.id)).toMatchObject({ breadcrumb: "Nørrevænget › Etape 1 › Hus 1", depth: 2 });
    } finally {
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(listAllProjectNodesForComparison(sessionFor(carpenter))).rejects.toThrow("Not authorized");
  });
});
