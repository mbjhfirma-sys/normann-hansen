"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { getDayEntries, updateTimeEntry, createTimeEntry } from "@/lib/data/time-entries";
import { formatCopenhagenTime } from "@/lib/time";

export async function getDayEntriesAction(userId: number, date: string) {
  const session = await requireOwnerSession();
  const entries = await getDayEntries(session, userId, date);
  return entries.map((entry) => ({
    id: entry.id,
    type: entry.type,
    projectId: entry.projectId,
    projectName: entry.projectName,
    startTime: formatCopenhagenTime(entry.startedAt),
    endTime: entry.endedAt ? formatCopenhagenTime(entry.endedAt) : null,
  }));
}

export async function updateTimeEntryAction(
  entryId: number,
  changes: { date: string; startTime: string; endTime: string }
) {
  const session = await requireOwnerSession();
  await updateTimeEntry(session, entryId, changes);
  revalidatePath("/timer");
}

export async function createTimeEntryAction(data: {
  userId: number;
  projectId: number;
  date: string;
  startTime: string;
  endTime: string;
}) {
  const session = await requireOwnerSession();
  await createTimeEntry(session, data);
  revalidatePath("/timer");
}
