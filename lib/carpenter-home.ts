// Pure helpers for app/(carpenter)/hjem/page.tsx, split out so they can be
// unit tested independently of the server component (which needs a live
// session/DB to render).

/**
 * Resolve which project the carpenter's "Dagens Arbejde" / "Dagens Opgaver"
 * cards should show: the earliest-starting project scheduled for today, or -
 * if nothing's scheduled - whichever normal-project entry already has the
 * most hours logged today, or null when neither applies.
 *
 * Extra-work entries are excluded from the logged-hours fallback: a case's
 * projectId is whichever tree node the case itself targets (set server-side
 * in saveMyDayEntries), which isn't necessarily a node the carpenter is
 * directly assigned to - getProjectAssignees/listTasks/listProjectMaterialRequests
 * would then throw "Not authorized" for it.
 */
export function resolveActiveProjectId(
  todaySchedule: { projectId: number }[],
  loggedEntries: { projectId: number | null; extraWorkCaseId: number | null; hours: number }[]
): number | null {
  if (todaySchedule[0]) return todaySchedule[0].projectId;

  const normalEntries = loggedEntries.filter(
    (e): e is { projectId: number; extraWorkCaseId: null; hours: number } => e.extraWorkCaseId == null && e.projectId != null
  );
  if (normalEntries.length === 0) return null;
  return [...normalEntries].sort((a, b) => b.hours - a.hours)[0].projectId;
}

function scheduleMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * When nothing's been saved yet today, suggest the tally card start out
 * pre-filled with today's earliest-starting scheduled project, at the
 * scheduled shift's own length (rounded to the nearest half-hour, floored at
 * 0.5t) - a friendlier starting point than an empty card or an arbitrary 1t.
 */
export function resolveDefaultDayEntry(
  scheduledProjects: { id: number; startTime: string; endTime: string }[]
): { projectId: number; hours: number } | null {
  if (scheduledProjects.length === 0) return null;
  const earliest = [...scheduledProjects].sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const minutes = scheduleMinutes(earliest.endTime) - scheduleMinutes(earliest.startTime);
  const hours = Math.max(0.5, Math.round(minutes / 30) * 0.5);
  return { projectId: earliest.id, hours };
}
