"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { updateTimeEntry, createTimeEntry, approveTimeEntries } from "@/lib/data/time-entries";

export async function updateTimeEntryAction(
  entryId: number,
  changes: { date: string; startTime: string; endTime: string; activity?: string }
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
  activity?: string;
}) {
  const session = await requireOwnerSession();
  await createTimeEntry(session, data);
  revalidatePath("/timer");
}

export async function approveTimeEntriesAction(entryIds: number[]) {
  const session = await requireOwnerSession();
  await approveTimeEntries(session, entryIds);
  revalidatePath("/timer");
}
