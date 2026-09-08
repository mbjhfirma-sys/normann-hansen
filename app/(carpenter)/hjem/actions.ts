"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { clockIn, startBreak, endBreak, clockOut } from "@/lib/data/time-entries";

export async function clockInAction(projectId: number, extraWorkCaseId?: number) {
  const session = await requireSession();
  await clockIn(session, projectId, extraWorkCaseId);
  revalidatePath("/hjem");
}

export async function startBreakAction() {
  const session = await requireSession();
  await startBreak(session);
  revalidatePath("/hjem");
}

export async function endBreakAction() {
  const session = await requireSession();
  await endBreak(session);
  revalidatePath("/hjem");
}

export async function clockOutAction() {
  const session = await requireSession();
  await clockOut(session);
  revalidatePath("/hjem");
}
