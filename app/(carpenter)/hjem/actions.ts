"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { saveMyDayEntries, type DayEntryInput } from "@/lib/data/time-entries";
import { copenhagenDateString } from "@/lib/time";

export async function saveMyDayEntriesAction(items: DayEntryInput[]): Promise<void> {
  const session = await requireSession();
  await saveMyDayEntries(session, copenhagenDateString(new Date()), items);
  revalidatePath("/hjem");
}
