import { describe, it, expect } from "vitest";
import { resolveActiveProjectId, resolveDefaultDayEntry } from "./carpenter-home";

describe("resolveActiveProjectId", () => {
  it("prefers the earliest-starting scheduled project when one exists", () => {
    const todaySchedule = [{ projectId: 1 }, { projectId: 2 }];
    expect(resolveActiveProjectId(todaySchedule, [])).toBe(1);
  });

  it("falls back to the normal-work entry with the most hours logged today when nothing is scheduled", () => {
    const loggedEntries = [
      { projectId: 1, extraWorkCaseId: null, hours: 2 },
      { projectId: 2, extraWorkCaseId: null, hours: 5 },
    ];
    expect(resolveActiveProjectId([], loggedEntries)).toBe(2);
  });

  it("ignores extra-work entries in the logged-hours fallback", () => {
    const loggedEntries = [{ projectId: 99, extraWorkCaseId: 5, hours: 8 }];
    expect(resolveActiveProjectId([], loggedEntries)).toBeNull();
  });

  it("returns null when nothing is scheduled and nothing normal is logged", () => {
    expect(resolveActiveProjectId([], [])).toBeNull();
  });
});

describe("resolveDefaultDayEntry", () => {
  it("returns null when nothing is scheduled today", () => {
    expect(resolveDefaultDayEntry([])).toBeNull();
  });

  it("suggests the earliest-starting scheduled project, with hours rounded to the nearest half-hour", () => {
    const scheduled = [
      { id: 2, startTime: "13:00", endTime: "17:00" },
      { id: 1, startTime: "07:00", endTime: "15:15" },
    ];
    expect(resolveDefaultDayEntry(scheduled)).toEqual({ projectId: 1, hours: 8.5 });
  });

  it("floors a suggestion below half an hour up to 0.5t", () => {
    const scheduled = [{ id: 1, startTime: "07:00", endTime: "07:10" }];
    expect(resolveDefaultDayEntry(scheduled)).toEqual({ projectId: 1, hours: 0.5 });
  });
});
