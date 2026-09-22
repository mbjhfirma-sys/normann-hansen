import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import {
  deriveStatus,
  deriveDailyLogStatus,
  getMyDayStatus,
  saveMyDayEntries,
  getTodayTeamStatus,
  getProjectHours,
  getTodayTotalMinutes,
  getMissingRegistrations,
  listWeekTimeEntriesForReview,
  updateTimeEntry,
  createTimeEntry,
  approveTimeEntries,
  getRecentTimeEntryActivity,
  getMyStatus,
  clockIn,
  startBreak,
  endBreak,
  clockOut,
} from "./time-entries";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
} from "@/db/test-helpers";
import { createScheduleEntry, deleteScheduleEntry } from "./schedule";
import { createExtraWorkCase } from "./extra-work";
import { db } from "@/db";
import { timeEntries, projectAssignments, extraWorkCases } from "@/db/schema";
import type { AppSession } from "./session";
import { copenhagenDateString, copenhagenDateTimeToUTC } from "@/lib/time";

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}

function assertTestDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run destructive test cleanup against a production environment");
  }
}

describe("deriveStatus", () => {
  const now = new Date("2026-09-07T10:00:00Z");

  it("is not_started with no entries and no schedule", () => {
    expect(deriveStatus({ now, scheduledStart: null, todayEntries: [] })).toBe("not_started");
  });

  it("is working when the latest entry is open work", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [{ type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: null }],
    });
    expect(status).toBe("working");
  });

  it("is on_break when the latest entry is open break", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [
        { type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: new Date("2026-09-07T09:00:00Z") },
        { type: "break", startedAt: new Date("2026-09-07T09:00:00Z"), endedAt: null },
      ],
    });
    expect(status).toBe("on_break");
  });

  it("is finished when the latest entry is closed", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [{ type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: new Date("2026-09-07T09:30:00Z") }],
    });
    expect(status).toBe("finished");
  });

  it("is absent when scheduled more than 2 hours ago with no entries", () => {
    const status = deriveStatus({ now, scheduledStart: "07:00:00", todayEntries: [] });
    expect(status).toBe("absent");
  });
});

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
    expect(result.locked).toBe(false);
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
    expect(result.locked).toBe(false);
  });

  it("reports locked when any of today's entries are already approved", async () => {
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
    expect(result.locked).toBe(true);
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

  it("refuses to change anything once a day's entries are approved", async () => {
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

    await expect(saveMyDayEntries(session, today, [{ projectId: project.id, hours: 5 }])).rejects.toThrow(
      "allerede godkendt"
    );
    const unchanged = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect((unchanged[0].endedAt!.getTime() - unchanged[0].startedAt.getTime()) / 3600000).toBe(4);
  });

  it("refuses to edit a date other than today", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSessionFor(carpenter.id);

    await expect(saveMyDayEntries(session, "2020-01-01", [])).rejects.toThrow("Kun dagens timer");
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
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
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
  });
});

function carpenterSessionFor(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("clock in/out", () => {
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

  it("clocks in, takes a break, resumes, and clocks out", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);

    let status = await getMyStatus(session);
    expect(status.status).toBe("not_started");
    expect(status.openEntry).toBeNull();

    const work = await clockIn(session, project.id);
    expect(work.type).toBe("work");
    status = await getMyStatus(session);
    expect(status.status).toBe("working");
    expect(status.openEntry?.id).toBe(work.id);
    expect(status.openEntry?.startedAt).toBeInstanceOf(Date);
    expect(status.openEntry?.startedAt.getTime()).toBe(work.startedAt.getTime());

    const brk = await startBreak(session);
    expect(brk.type).toBe("break");
    status = await getMyStatus(session);
    expect(status.status).toBe("on_break");
    expect(status.openEntry?.startedAt.getTime()).toBe(brk.startedAt.getTime());

    const resumed = await endBreak(session);
    expect(resumed.type).toBe("work");
    expect(resumed.projectId).toBe(project.id);
    status = await getMyStatus(session);
    expect(status.status).toBe("working");

    const closed = await clockOut(session);
    expect(closed.endedAt).not.toBeNull();
    status = await getMyStatus(session);
    expect(status.status).toBe("finished");
    expect(status.openEntry).toBeNull();
  }, 20000);

  it("rejects clocking in to a project the carpenter is not assigned to", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);

    await expect(clockIn(session, project.id)).rejects.toThrow("Not authorized");
  });

  it("rejects clocking in twice without clocking out", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);

    await clockIn(session, project.id);
    await expect(clockIn(session, project.id)).rejects.toThrow("Already clocked in");
  });

  it("rejects starting a break with no open work entry", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSessionFor(carpenter.id);

    await expect(startBreak(session)).rejects.toThrow("No open work entry");
  });

  it("clocking in against an extra-work case derives the project from the case (ignoring a mismatched caller projectId), marks it non-bonus-eligible, and carries that through a break", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const caseProject = await createTestProject({ name: "Case Project" });
    cleanupProjects.push(caseProject.id);
    const otherProject = await createTestProject({ name: "Other Project" });
    cleanupProjects.push(otherProject.id);
    await db.insert(projectAssignments).values({ projectId: caseProject.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);

    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: caseProject.id, title: "Ekstra" });

    try {
      // Passing otherProject.id alongside the case is deliberately wrong input -
      // the case's own project must win, never the caller-supplied one.
      const work = await clockIn(session, otherProject.id, workCase.id);
      expect(work.projectId).toBe(caseProject.id);
      expect(work.extraWorkCaseId).toBe(workCase.id);
      expect(work.bonusEligible).toBe(false);

      const brk = await startBreak(session);
      expect(brk.extraWorkCaseId).toBe(workCase.id);
      expect(brk.bonusEligible).toBe(false);

      const resumed = await endBreak(session);
      expect(resumed.extraWorkCaseId).toBe(workCase.id);
      expect(resumed.bonusEligible).toBe(false);
      expect(resumed.projectId).toBe(caseProject.id);

      const status = await getMyStatus(session);
      expect(status.openEntry?.extraWorkCaseId).toBe(workCase.id);
      expect(status.openEntry?.extraWorkCaseTitle).toBe("Ekstra");

      await clockOut(session);
    } finally {
      // The work/break/resumed entries still reference workCase - clear
      // those before the case itself, or the delete violates the FK.
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  }, 20000);

  it("rejects clocking in against an extra-work case with no assignment anywhere in its project tree", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);

    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Ekstra" });
    try {
      await expect(clockIn(session, project.id, workCase.id)).rejects.toThrow("Not authorized");
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("rejects clocking in against a closed extra-work case", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);

    const [workCase] = await db
      .insert(extraWorkCases)
      .values({ projectId: project.id, title: "Ekstra", status: "completed", createdBy: owner.id })
      .returning();
    try {
      await expect(clockIn(session, project.id, workCase.id)).rejects.toThrow("Ekstraopgaven er lukket");
    } finally {
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });
});
