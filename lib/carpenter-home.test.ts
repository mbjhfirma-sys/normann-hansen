import { describe, it, expect } from "vitest";
import { resolveActiveProjectId } from "./carpenter-home";

function normalEntry(projectId: number) {
  return { projectId, extraWorkCaseId: null };
}

describe("resolveActiveProjectId", () => {
  it("prefers the open entry's project over the earliest-starting scheduled project", () => {
    // Scenario from the bug report: carpenter is scheduled today for
    // Project A (07:00, earliest) and Project B (13:00), but has clocked
    // into B. The open entry must win even though A sorts first.
    const todaySchedule = [{ projectId: 1 /* A, 07:00 */ }, { projectId: 2 /* B, 13:00 */ }];
    expect(resolveActiveProjectId(normalEntry(2), todaySchedule)).toBe(2);
  });

  it("falls back to the earliest-starting scheduled project when there is no open entry", () => {
    const todaySchedule = [{ projectId: 1 }, { projectId: 2 }];
    expect(resolveActiveProjectId(null, todaySchedule)).toBe(1);
    expect(resolveActiveProjectId(undefined, todaySchedule)).toBe(1);
  });

  it("returns null when there is no open entry and nothing scheduled today", () => {
    expect(resolveActiveProjectId(null, [])).toBeNull();
  });

  it("returns the open entry's project even when nothing is scheduled today", () => {
    expect(resolveActiveProjectId(normalEntry(3), [])).toBe(3);
  });

  it("falls back to today's schedule for an extra-work open entry, ignoring the case's own project", () => {
    // The case's project isn't necessarily one the carpenter is directly
    // assigned to - using it here would 401 the crew/tasks/materials fetch.
    const todaySchedule = [{ projectId: 1 }];
    expect(resolveActiveProjectId({ projectId: 99, extraWorkCaseId: 5 }, todaySchedule)).toBe(1);
    expect(resolveActiveProjectId({ projectId: 99, extraWorkCaseId: 5 }, [])).toBeNull();
  });
});
