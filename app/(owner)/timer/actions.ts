"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { updateTimeEntry, createTimeEntry, deleteTimeEntry, approveTimeEntries } from "@/lib/data/time-entries";
import { notifyChange } from "@/lib/realtime";

export async function updateTimeEntryAction(
  entryId: number,
  changes: { date: string; startTime: string; endTime: string; activity?: string; extraWorkCaseId?: number | null }
) {
  const session = await requireOwnerSession();
  await updateTimeEntry(session, entryId, changes);
  revalidatePath("/timer");
  notifyChange();
}

export async function createTimeEntryAction(data: {
  userId: number;
  projectId: number;
  date: string;
  startTime: string;
  endTime: string;
  activity?: string;
  extraWorkCaseId?: number;
}) {
  const session = await requireOwnerSession();
  await createTimeEntry(session, data);
  revalidatePath("/timer");
  notifyChange();
}

export async function deleteTimeEntryAction(entryId: number) {
  const session = await requireOwnerSession();
  await deleteTimeEntry(session, entryId);
  revalidatePath("/timer");
  notifyChange();
}

export async function approveTimeEntriesAction(entryIds: number[]) {
  const session = await requireOwnerSession();
  await approveTimeEntries(session, entryIds);
  revalidatePath("/timer");
  notifyChange();
}
