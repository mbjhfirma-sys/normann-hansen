"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { saveMyDayEntries, type DayEntryInput } from "@/lib/data/time-entries";
import { copenhagenDateString } from "@/lib/time";

export async function saveMyDayEntriesAction(items: DayEntryInput[]): Promise<void> {
  const session = await requireSession();
  const touchedProjectIds = await saveMyDayEntries(session, copenhagenDateString(new Date()), items);
  revalidatePath("/hjem");
  // Owner and carpenter project routes are separate URL namespaces (see
  // CLAUDE.md), so a saved entry's time-target balance needs both revalidated
  // to show up without a manual reload on either side.
  for (const projectId of touchedProjectIds) {
    revalidatePath(`/projekter/${projectId}`);
    revalidatePath(`/mine-projekter/${projectId}`);
  }
}
