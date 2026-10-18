"use server";

import { requireOwnerSession } from "@/lib/data/session";
import { getHistoricalHoursComparison, type HistoricalComparisonRow, type HoursFilter } from "@/lib/data/projects";

export type HistoricalComparisonResult = { rows: HistoricalComparisonRow[]; error?: string };

/** Read-only - no mutation occurs, so there is nothing to revalidatePath/notifyChange. */
export async function getHistoricalHoursComparisonAction(
  projectIds: number[],
  filters: Pick<HoursFilter, "workType" | "from" | "to">
): Promise<HistoricalComparisonResult> {
  const session = await requireOwnerSession();
  try {
    const rows = await getHistoricalHoursComparison(session, projectIds, filters);
    return { rows };
  } catch (err) {
    return { rows: [], error: err instanceof Error ? err.message : "Kunne ikke hente sammenligning" };
  }
}
