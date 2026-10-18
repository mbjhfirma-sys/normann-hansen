"use server";

import { requireOwnerSession } from "@/lib/data/session";
import {
  getProjectHoursTree,
  getProjectHoursDetail,
  type HoursFilter,
  type HoursTreeNode,
  type TimeEntryDetailRow,
} from "@/lib/data/projects";

export type ProjectHoursTreeResult = { tree: HoursTreeNode | null; error?: string };

/** Read-only - no mutation occurs, so there is nothing to revalidatePath/notifyChange. */
export async function getProjectHoursTreeAction(projectId: number, filters: HoursFilter): Promise<ProjectHoursTreeResult> {
  const session = await requireOwnerSession();
  try {
    const tree = await getProjectHoursTree(session, projectId, filters);
    return { tree };
  } catch (err) {
    return { tree: null, error: err instanceof Error ? err.message : "Kunne ikke hente timer" };
  }
}

export type ProjectHoursDetailResult = { entries: TimeEntryDetailRow[]; error?: string };

export async function getProjectHoursDetailAction(projectId: number, filters: HoursFilter): Promise<ProjectHoursDetailResult> {
  const session = await requireOwnerSession();
  try {
    const entries = await getProjectHoursDetail(session, projectId, filters);
    return { entries };
  } catch (err) {
    return { entries: [], error: err instanceof Error ? err.message : "Kunne ikke hente detaljer" };
  }
}
