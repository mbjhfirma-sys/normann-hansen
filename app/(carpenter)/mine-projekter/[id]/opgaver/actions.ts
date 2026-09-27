"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { updateTaskStatus } from "@/lib/data/tasks";
import { notifyChange } from "@/lib/realtime";

export async function toggleTaskStatusAction(
  projectId: number,
  taskId: number,
  status: "not_started" | "in_progress" | "completed"
) {
  const session = await requireSession();
  await updateTaskStatus(session, taskId, status);
  revalidatePath(`/mine-projekter/${projectId}/opgaver`);
  revalidatePath(`/mine-projekter/${projectId}/overblik`);
  notifyChange();
}
