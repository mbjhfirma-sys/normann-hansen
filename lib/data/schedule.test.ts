import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject, deleteAllAssignmentsForProject } from "@/db/test-helpers";
import { getWeekSchedule, getMyWeekSchedule, createScheduleEntry, moveScheduleEntry, deleteScheduleEntry } from "./schedule";
import { getProjectAssignees } from "./projects";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  // createScheduleEntry/moveScheduleEntry now also create a project_assignments
  // row (see ensureProjectAssignment) - clear those first or the project/user
  // delete below fails on the foreign key.
  const projectIds = cleanupProjects.splice(0);
  await Promise.all(projectIds.map(deleteAllAssignmentsForProject));
  await Promise.all(projectIds.map(deleteTestProject));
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

  it("scheduling a carpenter grants them project access - the only assignment path in this app", async () => {
    // Many sequential round-trips (create x3, schedule x2, move, assignee reads) -
    // give it headroom beyond vitest's default 5s.
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    // Not assigned yet - getProjectAssignees (owner-only) confirms an empty team.
    expect(await getProjectAssignees(ownerSession(owner.id), project.id)).toHaveLength(0);

    const entry = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    const assignees = await getProjectAssignees(ownerSession(owner.id), project.id);
    expect(assignees.map((a) => a.id)).toContain(carpenter.id);

    // Idempotent: scheduling the same pair again doesn't duplicate the assignment row.
    const secondEntry = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-08",
      startTime: "07:00",
      endTime: "15:00",
    });
    const assigneesAfterSecondSchedule = await getProjectAssignees(ownerSession(owner.id), project.id);
    expect(assigneesAfterSecondSchedule.filter((a) => a.id === carpenter.id)).toHaveLength(1);

    // Moving the entry to a different carpenter assigns that one too.
    const other = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(other.id);
    await moveScheduleEntry(ownerSession(owner.id), entry.id, { userId: other.id });
    const assigneesAfterMove = await getProjectAssignees(ownerSession(owner.id), project.id);
    expect(assigneesAfterMove.map((a) => a.id)).toContain(other.id);

    await deleteScheduleEntry(ownerSession(owner.id), entry.id);
    await deleteScheduleEntry(ownerSession(owner.id), secondEntry.id);
  }, 15000);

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
