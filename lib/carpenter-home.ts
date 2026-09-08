// Pure helpers for app/(carpenter)/hjem/page.tsx, split out so the
// active-project resolution can be unit tested independently of the server
// component (which needs a live session/DB to render).

/**
 * Resolve which project the carpenter's "Dagens Arbejde" / "Dagens Opgaver"
 * cards should show: the project they are actually clocked into if there is
 * an open time entry, otherwise the earliest-starting project scheduled for
 * today (today's schedule is expected pre-sorted by startTime), otherwise
 * null when neither applies.
 *
 * Open-entry precedence matters: a carpenter can be scheduled for more than
 * one project today (e.g. Project A at 07:00 and Project B at 13:00) but only
 * ever clocked into one of them at a time. If they picked and clocked into
 * the later-starting project B, `openEntry.projectId` is B and must win over
 * `todaySchedule[0]`, which would still be A.
 *
 * An extra-work entry is excluded from this precedence: its `projectId` is
 * whichever tree node the extra-work case itself targets (set server-side in
 * clockIn), which is not necessarily a node the carpenter is directly
 * assigned to - getProjectAssignees/listTasks/listProjectMaterialRequests
 * would then throw "Not authorized" for it. Extra work also isn't part of
 * the scheduled production plan the "Dagens Arbejde" card is about, so it
 * falls back to today's actual schedule instead.
 */
export function resolveActiveProjectId(
  openEntry: { projectId: number; extraWorkCaseId: number | null } | null | undefined,
  todaySchedule: { projectId: number }[]
): number | null {
  if (openEntry && openEntry.extraWorkCaseId == null) return openEntry.projectId;
  return todaySchedule[0]?.projectId ?? null;
}
