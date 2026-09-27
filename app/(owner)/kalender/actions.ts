"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createScheduleEntry, moveScheduleEntry, deleteScheduleEntry, copyPreviousWeekSchedule } from "@/lib/data/schedule";
import { listProjects } from "@/lib/data/projects";
import { listCarpenters } from "@/lib/data/users";
import { notifyChange } from "@/lib/realtime";

type ScheduleEntryInput = { projectId: number; userId: number; date: string; startTime: string; endTime: string };
type RequireOwnerSession = Awaited<ReturnType<typeof requireOwnerSession>>;

function enrichWith(
  projects: { id: number; name: string }[],
  carpenters: { id: number; name: string }[],
  entry: { id: number; projectId: number; userId: number; date: string; startTime: string; endTime: string }
) {
  const project = projects.find((p) => p.id === entry.projectId);
  const carpenter = carpenters.find((c) => c.id === entry.userId);
  return {
    id: entry.id,
    projectId: entry.projectId,
    projectName: project?.name ?? "",
    userId: entry.userId,
    userName: carpenter?.name ?? "",
    date: entry.date,
    startTime: entry.startTime,
    endTime: entry.endTime,
  };
}

async function enrich(
  session: RequireOwnerSession,
  entry: { id: number; projectId: number; userId: number; date: string; startTime: string; endTime: string }
) {
  const [projects, carpenters] = await Promise.all([listProjects(session), listCarpenters(session)]);
  return enrichWith(projects, carpenters, entry);
}

export async function createScheduleEntryAction(data: ScheduleEntryInput) {
  const session = await requireOwnerSession();
  const entry = await createScheduleEntry(session, data);
  revalidatePath("/kalender");
  notifyChange();
  return enrich(session, entry);
}

export async function moveScheduleEntryAction(entryId: number, changes: Partial<ScheduleEntryInput>) {
  const session = await requireOwnerSession();
  const entry = await moveScheduleEntry(session, entryId, changes);
  revalidatePath("/kalender");
  notifyChange();
  return enrich(session, entry);
}

export async function deleteScheduleEntryAction(entryId: number) {
  const session = await requireOwnerSession();
  await deleteScheduleEntry(session, entryId);
  revalidatePath("/kalender");
  notifyChange();
}

export async function copyPreviousWeekAction(weekStart: string) {
  const session = await requireOwnerSession();
  const { created } = await copyPreviousWeekSchedule(session, weekStart);
  const [projects, carpenters] = await Promise.all([listProjects(session), listCarpenters(session)]);
  revalidatePath("/kalender");
  notifyChange();
  return { created: created.map((entry) => enrichWith(projects, carpenters, entry)) };
}
