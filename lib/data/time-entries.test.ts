import { describe, it, expect, afterEach, vi } from "vitest";
import { eq } from "drizzle-orm";
import {
  deriveDailyLogStatus,
  getMyDayStatus,
  saveMyDayEntries,
  getTodayTeamStatus,
  getProjectHours,
  getTodayTotalMinutes,
  getMissingRegistrations,
  getWeekActualTimeEntries,
  listWeekTimeEntriesForReview,
  updateTimeEntry,
  createTimeEntry,
  deleteTimeEntry,
  approveTimeEntries,
  getRecentTimeEntryActivity,
} from "./time-entries";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { createScheduleEntry, deleteScheduleEntry } from "./schedule";
import { createExtraWorkCase, getExtraWorkCaseHours } from "./extra-work";
import { createProject } from "./projects";
import { db } from "@/db";
import { timeEntries, projectAssignments, extraWorkCases } from "@/db/schema";
import type { AppSession } from "./session";
import { copenhagenDateString, copenhagenDateTimeToUTC } from "@/lib/time";
import { getMondayOf } from "@/lib/calendar-week";

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}

function assertTestDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run destructive test cleanup against a production environment");
  }
}

describe("deriveDailyLogStatus", () => {
  const now = new Date("2026-09-07T10:00:00Z");

  it("is not_started with nothing logged and no schedule", () => {
    expect(deriveDailyLogStatus(now, null, false)).toBe("not_started");
  });

  it("is logged whenever something has been saved today, regardless of schedule", () => {
    expect(deriveDailyLogStatus(now, "07:00", true)).toBe("logged");
    expect(deriveDailyLogStatus(now, null, true)).toBe("logged");
  });

  it("is absent when scheduled more than 2 hours ago with nothing logged", () => {
    expect(deriveDailyLogStatus(now, "07:00", false)).toBe("absent");
  });

  it("is not_started when scheduled less than 2 hours ago with nothing logged", () => {
    // now is 10:00 UTC = 12:00 Copenhagen (UTC+2 in September); scheduled 11:00 is 1h ago
    expect(deriveDailyLogStatus(now, "11:00", false)).toBe("not_started");
  });
});

describe("getMyDayStatus", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("is not_started with nothing saved and nothing scheduled", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSessionFor(carpenter.id);

    const result = await getMyDayStatus(session);
    expect(result.status).toBe("not_started");
    expect(result.entries).toEqual([]);
    expect(result.totalMinutesToday).toBe(0);
    expect(result.approved).toBe(false);
    expect(result.scheduledProjects).toEqual([]);
  });

  it("reflects a saved entry as logged, with hours and name", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Villavej 12" });
    cleanupProjects.push(project.id);
    const today = copenhagenDateString(new Date());
    const startedAt = copenhagenDateTimeToUTC(today, "07:00");
    const endedAt = new Date(startedAt.getTime() + 4 * 3600000);
    await db.insert(timeEntries).values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt });

    const result = await getMyDayStatus(carpenterSessionFor(carpenter.id));
    expect(result.status).toBe("logged");
    expect(result.entries).toEqual([{ projectId: project.id, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }]);
    expect(result.totalMinutesToday).toBe(240);
    expect(result.approved).toBe(false);
  });

  it("reports approved when any of today's entries are already approved", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const today = copenhagenDateString(new Date());
    const startedAt = copenhagenDateTimeToUTC(today, "07:00");
    const endedAt = new Date(startedAt.getTime() + 2 * 3600000);
    await db
      .insert(timeEntries)
      .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt, approvalStatus: "approved" });

    const result = await getMyDayStatus(carpenterSessionFor(carpenter.id));
    expect(result.approved).toBe(true);
  });
});

describe("saveMyDayEntries", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) {
      await deleteAllAssignmentsForProject(id);
      await deleteTestProject(id);
    }
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("inserts one row per submitted item, computing started/ended from a fixed anchor plus hours", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);

    const status = await getMyDayStatus(session, today);
    expect(status.entries).toEqual([{ projectId: project.id, extraWorkCaseId: null, name: project.name, hours: 4 }]);
  });

  it("leaves a self-registered entry pending (not locked), so the carpenter can still edit it afterward", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);

    const [row] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(row.approvalStatus).toBe("pending");

    const status = await getMyDayStatus(session, today);
    expect(status.approved).toBe(false);

    // The actual point: a second save (correcting the hours) must still go
    // through - registering once must not lock the carpenter out of fixing
    // their own mistake. Only an owner's explicit approval does that.
    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 6 }]);
    const [updated] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect((updated.endedAt!.getTime() - updated.startedAt.getTime()) / 3600000).toBe(6);
  });

  it("rejects normal work against a project the carpenter is not assigned to", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await expect(saveMyDayEntries(session, today, [{ projectId: project.id, hours: 2 }])).rejects.toThrow("Not authorized");
  });

  it("derives the project from an extra-work case and marks it non-bonus-eligible", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Flyt dør" });

    try {
      await saveMyDayEntries(session, today, [{ extraWorkCaseId: workCase.id, hours: 3 }]);
      const [row] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      expect(row.projectId).toBe(project.id);
      expect(row.extraWorkCaseId).toBe(workCase.id);
      expect(row.bonusEligible).toBe(false);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("rejects an extra-work case with no assignment anywhere in its project tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Flyt dør" });

    try {
      await expect(saveMyDayEntries(session, today, [{ extraWorkCaseId: workCase.id, hours: 2 }])).rejects.toThrow(
        "Not authorized"
      );
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("updates an existing row's hours on a second save instead of duplicating it", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 6.5 }]);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(1);
    expect((rows[0].endedAt!.getTime() - rows[0].startedAt.getTime()) / 3600000).toBe(6.5);
  });

  it("deletes a row for an item no longer present in the submitted list", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const projectA = await createTestProject({ name: "A" });
    cleanupProjects.push(projectA.id);
    const projectB = await createTestProject({ name: "B" });
    cleanupProjects.push(projectB.id);
    await db.insert(projectAssignments).values([
      { projectId: projectA.id, userId: carpenter.id },
      { projectId: projectB.id, userId: carpenter.id },
    ]);
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [
      { projectId: projectA.id, hours: 2 },
      { projectId: projectB.id, hours: 3 },
    ]);
    await saveMyDayEntries(session, today, [{ projectId: projectA.id, hours: 2 }]);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].projectId).toBe(projectA.id);
  });

  it("deletes a row when it's resubmitted with 0 hours instead of being omitted", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 0 }]);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(0);
  });

  it("still allows editing an already owner-approved entry, and leaves its approval status untouched", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    const [row] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    await db.update(timeEntries).set({ approvalStatus: "approved" }).where(eq(timeEntries.id, row.id));

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 5 }]);

    const updated = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(updated).toHaveLength(1);
    expect((updated[0].endedAt!.getTime() - updated[0].startedAt.getTime()) / 3600000).toBe(5);
    // The owner's earlier review stays on record - editing doesn't quietly
    // erase it, it just no longer blocks the carpenter from fixing things.
    expect(updated[0].approvalStatus).toBe("approved");
  });

  it("allows registering/editing a past date (fixing a mistake noticed later), rejects only a future date", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const yesterday = copenhagenDateString(new Date(Date.now() - 86400000));
    const tomorrow = copenhagenDateString(new Date(Date.now() + 86400000));

    await saveMyDayEntries(session, yesterday, [{ projectId: project.id, hours: 5 }]);
    const yesterdayStatus = await getMyDayStatus(session, yesterday);
    expect(yesterdayStatus.totalMinutesToday).toBe(300);

    await expect(saveMyDayEntries(session, tomorrow, [{ projectId: project.id, hours: 3 }])).rejects.toThrow(
      "fremtidig dato"
    );
  });

  it("accepts an empty list, deleting every entry for the day", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    await saveMyDayEntries(session, today, []);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(0);
  });
});

describe("saveMyDayEntries → owner-facing reads", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) {
      await deleteAllAssignmentsForProject(id);
      await deleteTestProject(id);
    }
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("hours a carpenter logs against a project show up on that project's owner-side hours", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Mads Jensen" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Villavej 12" });
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(carpenterSessionFor(carpenter.id), today, [{ projectId: project.id, hours: 4 }]);

    const hours = await getProjectHours(ownerSession(owner.id), project.id);
    const carpenterHours = hours.entries.find((h) => h.userId === carpenter.id);
    expect(carpenterHours?.userName).toBe("Mads Jensen");
    expect(carpenterHours?.totalMinutes).toBe(240);

    // Also visible on the owner's company-wide weekly Timer review table.
    const weekStart = getMondayOf(new Date());
    const weekEntries = await listWeekTimeEntriesForReview(ownerSession(owner.id), weekStart);
    const reviewRow = weekEntries.find((e) => e.userId === carpenter.id && e.projectId === project.id);
    expect(reviewRow).toBeDefined();
    expect(reviewRow?.userName).toBe("Mads Jensen");
    expect(reviewRow?.extraWorkCaseId).toBeNull();
  });

  it("rolls a Blok's hours up into its parent Etape's weekly Timer tab, not just the exact node queried", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Mads Jensen" });
    cleanupUsers.push(carpenter.id);
    const top = await createTestProject({ name: "Søndervænget" });
    cleanupProjects.push(top.id);
    const etape = await createProject(ownerSession(owner.id), { name: "Etape 1", parentProjectId: top.id });
    const blok = await createProject(ownerSession(owner.id), { name: "Blok A", parentProjectId: etape.id });
    await db.insert(projectAssignments).values({ projectId: blok.id, userId: carpenter.id });

    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: blok.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T11:00:00Z"), // 240 min, logged on the leaf Blok only
      })
      .returning();

    try {
      // The bug this guards: querying the Etape's own getProjectHours used
      // to scope strictly to timeEntries.projectId = etape.id, reporting 0
      // even though 240 real minutes were clearly logged two levels down -
      // directly contradicting what getProjectHoursTree shows for the same
      // node on the same page.
      const etapeHours = await getProjectHours(ownerSession(owner.id), etape.id);
      expect(etapeHours.entries.find((h) => h.userId === carpenter.id)?.totalMinutes).toBe(240);
      expect(etapeHours.totalMinutes).toBe(240);

      const topHours = await getProjectHours(ownerSession(owner.id), top.id);
      expect(topHours.totalMinutes).toBe(240);

      const blokHours = await getProjectHours(ownerSession(owner.id), blok.id);
      expect(blokHours.totalMinutes).toBe(240);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
      await deleteAllAssignmentsForProject(blok.id);
      await deleteTestProject(blok.id);
      await deleteTestProject(etape.id);
    }
  });

  it("hours a carpenter logs against an ekstraopgave show up on that specific case's owner-side hours", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Peter Hansen" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const today = copenhagenDateString(new Date());
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Flyt døråbning" });

    try {
      await saveMyDayEntries(carpenterSessionFor(carpenter.id), today, [{ extraWorkCaseId: workCase.id, hours: 2.5 }]);

      const caseHours = await getExtraWorkCaseHours(ownerSession(owner.id), workCase.id);
      const carpenterHours = caseHours.entries.find((h) => h.userId === carpenter.id);
      expect(carpenterHours?.userName).toBe("Peter Hansen");
      expect(carpenterHours?.totalMinutes).toBe(150);
      expect(caseHours.totalMinutes).toBe(150);

      // getProjectHours (the project's own Timer tab) is unaffected by this
      // redesign and still sums all work on the project's projectId,
      // extra-work included - it's still work done on that project, just a
      // different task within it. getExtraWorkCaseHours above is the
      // narrower, case-specific breakdown of that same time.
      const projectHours = await getProjectHours(ownerSession(owner.id), project.id);
      expect(projectHours.entries.find((h) => h.userId === carpenter.id)?.totalMinutes).toBe(150);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("getProjectHours also groups hours into a normal-work category and one category per ekstraopgave", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenterA = await createTestUser({ role: "carpenter", name: "Mads Jensen" });
    cleanupUsers.push(carpenterA.id);
    const carpenterB = await createTestUser({ role: "carpenter", name: "Peter Hansen" });
    cleanupUsers.push(carpenterB.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values([
      { projectId: project.id, userId: carpenterA.id },
      { projectId: project.id, userId: carpenterB.id },
    ]);
    const today = copenhagenDateString(new Date());
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Flyt døråbning" });

    try {
      await saveMyDayEntries(carpenterSessionFor(carpenterA.id), today, [{ projectId: project.id, hours: 4 }]);
      await saveMyDayEntries(carpenterSessionFor(carpenterB.id), today, [{ extraWorkCaseId: workCase.id, hours: 2 }]);

      const hours = await getProjectHours(ownerSession(owner.id), project.id);
      expect(hours.categories).toHaveLength(2);

      const normal = hours.categories.find((c) => c.key === "normal");
      expect(normal?.label).toBe("Almindeligt arbejde");
      expect(normal?.totalMinutes).toBe(240);
      expect(normal?.entries.find((e) => e.userId === carpenterA.id)?.totalMinutes).toBe(240);

      const extra = hours.categories.find((c) => c.key === `extra:${workCase.id}`);
      expect(extra?.label).toBe("Flyt døråbning");
      expect(extra?.totalMinutes).toBe(120);
      expect(extra?.entries.find((e) => e.userId === carpenterB.id)?.totalMinutes).toBe(120);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenterA.id));
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenterB.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("getProjectHours, when scoped to a week, counts an entry started just after Copenhagen midnight on the week's first day, even though that instant is still the previous day in UTC", async () => {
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

    try {
      const hours = await getProjectHours(ownerSession(owner.id), project.id, weekStart);
      expect(hours.totalMinutes).toBe(30);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
    }
  });
});

describe("getTodayTeamStatus", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("shows a carpenter with a saved entry as logged", async () => {
    // Freeze "now" to a safe mid-day instant: "4 hours ago" from real time
    // can cross the Copenhagen midnight boundary depending on when this
    // suite happens to run, which would make this test flake near midnight.
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
    try {
      const owner = await createTestUser({ role: "owner" });
      cleanupUsers.push(owner.id);
      const carpenter = await createTestUser({ role: "carpenter" });
      cleanupUsers.push(carpenter.id);
      const project = await createTestProject();
      cleanupProjects.push(project.id);

      const startedAt = new Date();
      startedAt.setHours(startedAt.getHours() - 4);
      const endedAt = new Date();
      const [entry] = await db
        .insert(timeEntries)
        .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt })
        .returning();

      const teamStatus = await getTodayTeamStatus(ownerSession(owner.id));
      const row = teamStatus.find((s) => s.user.id === carpenter.id);
      expect(row?.status).toBe("logged");
      expect(row?.currentProjectName).toBe(project.name);

      const hours = await getProjectHours(ownerSession(owner.id), project.id);
      const carpenterHours = hours.entries.find((h) => h.userId === carpenter.id);
      expect(carpenterHours?.totalMinutes).toBeGreaterThanOrEqual(239);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a carpenter with nothing logged and no schedule as not_started", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const teamStatus = await getTodayTeamStatus(ownerSession(owner.id));
    const row = teamStatus.find((s) => s.user.id === carpenter.id);
    expect(row?.status).toBe("not_started");
    expect(row?.currentProjectName).toBeNull();
  });

  it("flags today's latest entry as extra work and shows the case title, not the underlying project name", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Opretning af tagflade" });

    try {
      const startedAt = new Date();
      startedAt.setHours(startedAt.getHours() - 2);
      await db.insert(timeEntries).values({
        userId: carpenter.id,
        projectId: project.id,
        extraWorkCaseId: workCase.id,
        type: "work",
        startedAt,
        endedAt: new Date(),
        bonusEligible: false,
      });

      const teamStatus = await getTodayTeamStatus(ownerSession(owner.id));
      const row = teamStatus.find((s) => s.user.id === carpenter.id);
      expect(row?.isExtraWork).toBe(true);
      expect(row?.currentProjectName).toBe("Opretning af tagflade");
      // Still the real underlying project id, so a project's own "today's team" filter keeps working.
      expect(row?.currentProjectId).toBe(project.id);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });
});

describe("getTodayTotalMinutes", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("sums minutes across today's entries, treating an open entry as ongoing", async () => {
    // Freeze "now" to a safe mid-day instant: "2 hours ago" from real time
    // can cross the Copenhagen midnight boundary depending on when this
    // suite happens to run, which would make this test flake near midnight.
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
    try {
      const owner = await createTestUser({ role: "owner" });
      cleanupUsers.push(owner.id);
      const carpenter = await createTestUser({ role: "carpenter" });
      cleanupUsers.push(carpenter.id);
      const project = await createTestProject();
      cleanupProjects.push(project.id);

      const startedAt = new Date();
      startedAt.setHours(startedAt.getHours() - 2);
      await db.insert(timeEntries).values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt });

      const total = await getTodayTotalMinutes(ownerSession(owner.id));
      expect(total).toBeGreaterThanOrEqual(119);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("getMissingRegistrations", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];
  const cleanupSchedule: { session: AppSession; id: number }[] = [];

  afterEach(async () => {
    for (const { session, id } of cleanupSchedule.splice(0)) await deleteScheduleEntry(session, id);
    // createScheduleEntry also creates a project_assignments row (see
    // ensureProjectAssignment) - clear it or the project delete below fails.
    for (const id of cleanupProjects.splice(0)) {
      await deleteAllAssignmentsForProject(id);
      await deleteTestProject(id);
    }
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("flags a carpenter scheduled yesterday with no time entry that day", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const session = ownerSession(owner.id);
    // "yesterday" relative to the Copenhagen calendar day, not raw UTC -
    // toISOString() alone drifts a day near Copenhagen midnight (UTC+1/+2),
    // which getMissingRegistrations (correctly Copenhagen-aware) wouldn't match.
    const todayStr = copenhagenDateString(new Date());
    const yesterday = new Date(todayStr + "T00:00:00Z");
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    const entry = await createScheduleEntry(session, {
      projectId: project.id,
      userId: carpenter.id,
      date: yesterdayStr,
      startTime: "07:00",
      endTime: "15:00",
    });
    cleanupSchedule.push({ session, id: entry.id });

    const missing = await getMissingRegistrations(session);
    expect(missing.some((m) => m.userId === carpenter.id)).toBe(true);
  });
});

describe("getWeekActualTimeEntries", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];
  const cleanupEntryIds: number[] = [];

  afterEach(async () => {
    for (const id of cleanupEntryIds.splice(0)) await db.delete(timeEntries).where(eq(timeEntries.id, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("returns entries within the week window and excludes ones outside it", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Nyt tag" });
    cleanupProjects.push(project.id);

    const [inWeek] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-08T07:00:00Z"),
        endedAt: new Date("2026-09-08T15:00:00Z"),
      })
      .returning();
    cleanupEntryIds.push(inWeek.id);
    const [outOfWeek] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date("2026-09-20T07:00:00Z"),
        endedAt: new Date("2026-09-20T15:00:00Z"),
      })
      .returning();
    cleanupEntryIds.push(outOfWeek.id);

    const result = await getWeekActualTimeEntries(ownerSession(owner.id), "2026-09-07");
    expect(result.some((r) => r.id === inWeek.id)).toBe(true);
    expect(result.some((r) => r.id === outOfWeek.id)).toBe(false);
    const row = result.find((r) => r.id === inWeek.id)!;
    expect(row).toMatchObject({ userId: carpenter.id, projectId: project.id, projectName: "Nyt tag", minutes: 480, workType: "production" });
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(getWeekActualTimeEntries(carpenterSessionFor(carpenter.id), "2026-09-07")).rejects.toThrow("Not authorized");
  });
});

describe("listWeekTimeEntriesForReview / createTimeEntry / updateTimeEntry / approveTimeEntries", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("creates a manual entry (pending by default), lists it for the week, updates it, then approves it", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = ownerSession(owner.id);

    const created = await createTimeEntry(session, {
      userId: carpenter.id,
      projectId: project.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
      activity: "Tømrerarbejde - Tag",
    });
    expect(created.approvalStatus).toBe("pending");

    const weekEntries = await listWeekTimeEntriesForReview(session, "2026-09-07");
    const found = weekEntries.find((e) => e.id === created.id);
    expect(found).toBeDefined();
    expect(found!.projectName).toBe(project.name);
    expect(found!.activity).toBe("Tømrerarbejde - Tag");
    expect(found!.approvalStatus).toBe("pending");

    const updated = await updateTimeEntry(session, created.id, {
      date: "2026-09-07",
      startTime: "08:00",
      endTime: "16:00",
      activity: "Gipsmontage",
    });
    expect(updated.id).toBe(created.id);

    const afterUpdate = await listWeekTimeEntriesForReview(session, "2026-09-07");
    const foundAfterUpdate = afterUpdate.find((e) => e.id === created.id);
    expect(foundAfterUpdate!.activity).toBe("Gipsmontage");
    // Round-trip through the same Copenhagen conversion used to create it —
    // confirms the stored instant reflects the updated wall-clock time.
    const { formatCopenhagenTime } = await import("@/lib/time");
    expect(formatCopenhagenTime(foundAfterUpdate!.startedAt)).toBe("08:00");

    await approveTimeEntries(session, [created.id]);
    const afterApprove = await listWeekTimeEntriesForReview(session, "2026-09-07");
    expect(afterApprove.find((e) => e.id === created.id)!.approvalStatus).toBe("approved");
  });

  it("logs a real created/updated/approved activity trail readable via getRecentTimeEntryActivity", async () => {
    const owner = await createTestUser({ role: "owner", name: "Test Owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Test Carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = ownerSession(owner.id);

    const created = await createTimeEntry(session, {
      userId: carpenter.id,
      projectId: project.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });
    await updateTimeEntry(session, created.id, { date: "2026-09-07", startTime: "08:00", endTime: "16:00" });
    await approveTimeEntries(session, [created.id]);

    const activity = await getRecentTimeEntryActivity(session, 10);
    const forThisEntry = activity.filter((a) => a.targetName === "Test Carpenter" && a.projectName === project.name);
    expect(forThisEntry.map((a) => a.action)).toEqual(expect.arrayContaining(["created", "updated", "approved"]));
    expect(forThisEntry.every((a) => a.actorName === "Test Owner")).toBe(true);
  });

  it("createTimeEntry/updateTimeEntry derive the project from an extraWorkCaseId and mark it non-bonus-eligible, ignoring a mismatched caller projectId", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const caseProject = await createTestProject({ name: "Case Project" });
    cleanupProjects.push(caseProject.id);
    const otherProject = await createTestProject({ name: "Other Project" });
    cleanupProjects.push(otherProject.id);
    const session = ownerSession(owner.id);

    const workCase = await createExtraWorkCase(session, { projectId: caseProject.id, title: "Ekstra" });
    try {
      const created = await createTimeEntry(session, {
        userId: carpenter.id,
        projectId: otherProject.id,
        date: "2026-09-07",
        startTime: "07:00",
        endTime: "15:00",
        extraWorkCaseId: workCase.id,
      });
      expect(created.projectId).toBe(caseProject.id);
      expect(created.extraWorkCaseId).toBe(workCase.id);
      expect(created.bonusEligible).toBe(false);

      const updated = await updateTimeEntry(session, created.id, {
        date: "2026-09-07",
        startTime: "07:00",
        endTime: "15:00",
        extraWorkCaseId: null,
      });
      expect(updated.extraWorkCaseId).toBeNull();
      expect(updated.bonusEligible).toBe(true);
      // Reclassifying back to normal work doesn't retroactively move the entry
      // to a different project - it stays wherever it was logged.
      expect(updated.projectId).toBe(caseProject.id);
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("rejects a carpenter session on all four functions", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);

    await expect(listWeekTimeEntriesForReview(session, "2026-09-07")).rejects.toThrow("Not authorized");
    await expect(
      createTimeEntry(session, { userId: carpenter.id, projectId: project.id, date: "2026-09-07", startTime: "07:00", endTime: "15:00" })
    ).rejects.toThrow("Not authorized");
    await expect(updateTimeEntry(session, 1, { date: "2026-09-07", startTime: "07:00", endTime: "15:00" })).rejects.toThrow(
      "Not authorized"
    );
    await expect(approveTimeEntries(session, [1])).rejects.toThrow("Not authorized");
    await expect(deleteTimeEntry(session, 1)).rejects.toThrow("Not authorized");
  });

  it("createTimeEntry rejects an end time at or before the start time, instead of silently storing negative hours", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = ownerSession(owner.id);

    await expect(
      createTimeEntry(session, { userId: carpenter.id, projectId: project.id, date: "2026-09-07", startTime: "15:00", endTime: "07:00" })
    ).rejects.toThrow("Sluttidspunkt skal være efter starttidspunkt");
    await expect(
      createTimeEntry(session, { userId: carpenter.id, projectId: project.id, date: "2026-09-07", startTime: "07:00", endTime: "07:00" })
    ).rejects.toThrow("Sluttidspunkt skal være efter starttidspunkt");
  });

  it("updateTimeEntry rejects an end time at or before the start time, instead of silently storing negative hours", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = ownerSession(owner.id);

    const created = await createTimeEntry(session, {
      userId: carpenter.id,
      projectId: project.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    await expect(
      updateTimeEntry(session, created.id, { date: "2026-09-07", startTime: "15:00", endTime: "07:00" })
    ).rejects.toThrow("Sluttidspunkt skal være efter starttidspunkt");

    // Rejected update must not have touched the stored entry.
    const { formatCopenhagenTime } = await import("@/lib/time");
    const weekEntries = await listWeekTimeEntriesForReview(session, "2026-09-07");
    const found = weekEntries.find((e) => e.id === created.id);
    expect(formatCopenhagenTime(found!.startedAt)).toBe("07:00");
  });

  it("deletes a time entry, logs a deleted activity, and rejects an unknown entry", async () => {
    const owner = await createTestUser({ role: "owner", name: "Test Owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter", name: "Test Carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = ownerSession(owner.id);

    const created = await createTimeEntry(session, {
      userId: carpenter.id,
      projectId: project.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    await deleteTimeEntry(session, created.id);

    const afterDelete = await listWeekTimeEntriesForReview(session, "2026-09-07");
    expect(afterDelete.find((e) => e.id === created.id)).toBeUndefined();

    const activity = await getRecentTimeEntryActivity(session, 10);
    const deletedEntry = activity.find(
      (a) => a.action === "deleted" && a.targetName === "Test Carpenter" && a.projectName === project.name
    );
    expect(deletedEntry).toBeDefined();
    expect(deletedEntry?.actorName).toBe("Test Owner");

    // Re-deleting the same (already-deleted) id is a guaranteed-nonexistent
    // target derived from this test's own data - unlike a hardcoded literal,
    // it can never collide with a real row in this shared dev database no
    // matter how large its id sequence has grown.
    await expect(deleteTimeEntry(session, created.id)).rejects.toThrow("Time entry not found");
  });
});

function carpenterSessionFor(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}
