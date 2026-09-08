"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwnerSession } from "@/lib/data/session";
import { createProject, updateProjectStatus, deleteProject } from "@/lib/data/projects";
import { createExtraWorkCase, updateExtraWorkCaseStatus } from "@/lib/data/extra-work";
import { parseCreateProjectInput, parseProjectStatusInput, parseCreateExtraWorkCaseInput } from "./validation";

export type CreateProjectResult = { error?: string };

export async function createProjectAction(formData: FormData): Promise<CreateProjectResult> {
  const parsed = parseCreateProjectInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  await createProject(session, parsed.data);
  revalidatePath("/projekter");
  if (parsed.data.parentProjectId != null) {
    revalidatePath(`/projekter/${parsed.data.parentProjectId}`);
  }
  return {};
}

export type ProjectActionResult = { error?: string };

export async function updateProjectStatusAction(projectId: number, formData: FormData): Promise<ProjectActionResult> {
  const parsed = parseProjectStatusInput(formData);
  if (!parsed.success) {
    return { error: "Ugyldig status" };
  }

  const session = await requireOwnerSession();
  try {
    await updateProjectStatus(session, projectId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke opdatere status" };
  }
  revalidatePath("/projekter");
  revalidatePath(`/projekter/${projectId}`);
  return {};
}

export async function deleteProjectAction(projectId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await deleteProject(session, projectId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke slette projekt" };
  }
  revalidatePath("/projekter");
  redirect("/projekter");
}

export type CreateExtraWorkCaseResult = { error?: string };

export async function createExtraWorkCaseAction(formData: FormData): Promise<CreateExtraWorkCaseResult> {
  const parsed = parseCreateExtraWorkCaseInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await createExtraWorkCase(session, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke oprette ekstraopgave" };
  }
  revalidatePath(`/projekter/${parsed.data.projectId}`);
  return {};
}

export async function toggleExtraWorkCaseStatusAction(
  caseId: number,
  projectId: number,
  status: "open" | "completed"
): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await updateExtraWorkCaseStatus(session, caseId, status);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke opdatere ekstraopgave" };
  }
  revalidatePath(`/projekter/${projectId}`);
  return {};
}
