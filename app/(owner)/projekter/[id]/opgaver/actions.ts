"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createTask, updateTaskStatus, reorderTasks } from "@/lib/data/tasks";
import { notifyChange } from "@/lib/realtime";

export async function addTaskAction(projectId: number, title: string) {
  const session = await requireOwnerSession();
  const task = await createTask(session, projectId, title);
  revalidatePath(`/projekter/${projectId}/opgaver`);
  notifyChange();
  return task;
}

export async function cycleTaskStatusAction(
  projectId: number,
  taskId: number,
  status: "not_started" | "in_progress" | "completed"
) {
  const session = await requireOwnerSession();
  await updateTaskStatus(session, taskId, status);
  revalidatePath(`/projekter/${projectId}/opgaver`);
  revalidatePath(`/projekter/${projectId}/overblik`);
  notifyChange();
}

export async function moveTaskAction(projectId: number, orderedIds: number[]) {
  const session = await requireOwnerSession();
  await reorderTasks(session, projectId, orderedIds);
  revalidatePath(`/projekter/${projectId}/opgaver`);
  notifyChange();
}
