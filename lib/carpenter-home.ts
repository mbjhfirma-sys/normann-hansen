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
 */
export function resolveActiveProjectId(
  openEntryProjectId: number | null | undefined,
  todaySchedule: { projectId: number }[]
): number | null {
  return openEntryProjectId ?? todaySchedule[0]?.projectId ?? null;
}
