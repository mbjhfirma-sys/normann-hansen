"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { saveMyDayEntries, type DayEntryInput } from "@/lib/data/time-entries";
import { notifyChange } from "@/lib/realtime";
import { copenhagenDateString } from "@/lib/time";

/** `date` defaults to today (Hjem's own save button never passes one) - a
 * past-day edit from Mine Timer passes its specific date explicitly. */
export async function saveMyDayEntriesAction(items: DayEntryInput[], date?: string): Promise<void> {
  const session = await requireSession();
  const targetDate = date ?? copenhagenDateString(new Date());
  const touchedProjectIds = await saveMyDayEntries(session, targetDate, items);
  revalidatePath("/hjem");
  revalidatePath("/mine-timer");
  revalidatePath(`/mine-timer/${targetDate}`);
  // Owner and carpenter project routes are separate URL namespaces (see
  // CLAUDE.md), so a saved entry's time-target balance needs both revalidated
  // to show up without a manual reload on either side.
  for (const projectId of touchedProjectIds) {
    revalidatePath(`/projekter/${projectId}`);
    revalidatePath(`/mine-projekter/${projectId}`);
  }
  notifyChange();
}
