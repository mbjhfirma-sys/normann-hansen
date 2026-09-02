import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { getWeekSchedule, getMyWeekSchedule, createScheduleEntry, moveScheduleEntry, deleteScheduleEntry } from "./schedule";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  await Promise.all(cleanupProjects.splice(0).map(deleteTestProject));
  await Promise.all(cleanupUsers.splice(0).map(deleteTestUser));
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("schedule data layer", () => {
  it("creates, lists within week range, moves, and deletes a schedule entry", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const entry = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    const week = await getWeekSchedule(ownerSession(owner.id), "2026-09-07");
    expect(week.some((e) => e.id === entry.id && e.projectName === project.name)).toBe(true);

    const outsideWeek = await getWeekSchedule(ownerSession(owner.id), "2026-09-14");
    expect(outsideWeek.some((e) => e.id === entry.id)).toBe(false);

    const moved = await moveScheduleEntry(ownerSession(owner.id), entry.id, { date: "2026-09-08" });
    expect(moved.date).toBe("2026-09-08");

    await deleteScheduleEntry(ownerSession(owner.id), entry.id);
    const afterDelete = await getWeekSchedule(ownerSession(owner.id), "2026-09-07");
    expect(afterDelete.some((e) => e.id === entry.id)).toBe(false);
  });

  it("getMyWeekSchedule returns only the caller's own entries within the week", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const otherCarpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(otherCarpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const mine = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });
    const theirs = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: otherCarpenter.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    const week = await getMyWeekSchedule(carpenterSession(carpenter.id), "2026-09-07");
    expect(week.some((e) => e.id === mine.id)).toBe(true);
    expect(week.some((e) => e.id === theirs.id)).toBe(false);

    await deleteScheduleEntry(ownerSession(owner.id), mine.id);
    await deleteScheduleEntry(ownerSession(owner.id), theirs.id);
  });

  it("rejects a carpenter session on every function", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getWeekSchedule(carpenterSession(carpenter.id), "2026-09-07")).rejects.toThrow("Not authorized");
    await expect(
      createScheduleEntry(carpenterSession(carpenter.id), {
        projectId: project.id,
        userId: carpenter.id,
        date: "2026-09-07",
        startTime: "07:00",
        endTime: "15:00",
      })
    ).rejects.toThrow("Not authorized");
  });
});
