"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwnerSession } from "@/lib/data/session";
import {
  createProject,
  updateProject,
  updateProjectStatus,
  updateProjectTarget,
  deleteProject,
  assignEmployeeToProject,
  removeProjectAssignment,
  bulkAssignEmployeesToProject,
  replaceProjectAssignment,
} from "@/lib/data/projects";
import {
  createExtraWorkCase,
  updateExtraWorkCaseStatus,
  updateExtraWorkCase,
  updateExtraWorkCaseLocation,
  deleteExtraWorkCase,
  getExtraWorkCaseHours,
  getExtraWorkLocationOptions,
} from "@/lib/data/extra-work";
import type { ExtraWorkLocationOptions } from "@/components/projects/extra-work-location-picker";
import { notifyChange } from "@/lib/realtime";
import {
  parseCreateProjectInput,
  parseUpdateProjectInput,
  parseProjectStatusInput,
  parseUpdateProjectTargetInput,
  parseCreateExtraWorkCaseInput,
  parseUpdateExtraWorkCaseInput,
  parseUpdateExtraWorkCaseLocationInput,
} from "./validation";

export type CreateProjectResult = { error?: string };

export async function createProjectAction(formData: FormData): Promise<CreateProjectResult> {
  const parsed = parseCreateProjectInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await createProject(session, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke oprette projekt" };
  }
  revalidatePath("/projekter");
  if (parsed.data.parentProjectId != null) {
    revalidatePath(`/projekter/${parsed.data.parentProjectId}`);
  }
  notifyChange();
  return {};
}

export type ProjectActionResult = { error?: string };

export async function updateProjectAction(projectId: number, formData: FormData): Promise<ProjectActionResult> {
  const parsed = parseUpdateProjectInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await updateProject(session, projectId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke opdatere projekt" };
  }
  revalidatePath("/projekter");
  revalidatePath(`/projekter/${projectId}`);
  notifyChange();
  return {};
}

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
  notifyChange();
  return {};
}

export async function updateProjectTargetAction(projectId: number, formData: FormData): Promise<ProjectActionResult> {
  const parsed = parseUpdateProjectTargetInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  const targetMinutes = parsed.data.targetHours == null ? null : Math.round(parsed.data.targetHours * 60);
  try {
    await updateProjectTarget(session, projectId, targetMinutes);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke opdatere tidsmål" };
  }
  // A target set by the owner must reach the assigned carpenters' own routes
  // too, not just the owner's - these are separate URL namespaces (see
  // CLAUDE.md), so each needs its own revalidatePath call.
  revalidatePath(`/projekter/${projectId}`);
  revalidatePath(`/mine-projekter/${projectId}`);
  revalidatePath("/hjem");
  notifyChange();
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
  notifyChange();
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
  notifyChange();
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
  notifyChange();
  return {};
}

export async function updateExtraWorkCaseAction(
  caseId: number,
  projectId: number,
  formData: FormData
): Promise<ProjectActionResult> {
  const parsed = parseUpdateExtraWorkCaseInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await updateExtraWorkCase(session, caseId, parsed.data);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke opdatere ekstraopgave" };
  }
  revalidatePath(`/projekter/${projectId}`);
  notifyChange();
  return {};
}

/**
 * Moves a case's primary Blok/Etape (fixing a mis-attached one) and replaces
 * its secondary tags. Revalidates both the old and the new project's paths -
 * both pages' Ekstraopgaver panel and time-target card change.
 */
export async function updateExtraWorkCaseLocationAction(
  caseId: number,
  oldProjectId: number,
  formData: FormData
): Promise<ProjectActionResult> {
  const parsed = parseUpdateExtraWorkCaseLocationInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  try {
    await updateExtraWorkCaseLocation(session, caseId, parsed.data.newProjectId, parsed.data.tagProjectIds);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke flytte ekstraopgave" };
  }
  revalidatePath(`/projekter/${oldProjectId}`);
  revalidatePath(`/projekter/${parsed.data.newProjectId}`);
  notifyChange();
  return {};
}

export async function deleteExtraWorkCaseAction(caseId: number, projectId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await deleteExtraWorkCase(session, caseId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke slette ekstraopgave" };
  }
  revalidatePath(`/projekter/${projectId}`);
  notifyChange();
  return {};
}

function revalidateAssignmentPaths(projectId: number) {
  // Mirrors updateProjectTargetAction's cross-namespace revalidation - a
  // team change must reach the assigned carpenters' own routes too, and
  // /hjem since it affects which projects a carpenter can clock in against.
  revalidatePath(`/projekter/${projectId}`);
  revalidatePath(`/mine-projekter/${projectId}`);
  revalidatePath("/hjem");
}

export async function assignEmployeeAction(projectId: number, userId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await assignEmployeeToProject(session, projectId, userId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke tilføje medarbejder" };
  }
  revalidateAssignmentPaths(projectId);
  notifyChange();
  return {};
}

export async function removeAssignmentAction(projectId: number, userId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await removeProjectAssignment(session, projectId, userId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke fjerne medarbejder" };
  }
  revalidateAssignmentPaths(projectId);
  notifyChange();
  return {};
}

export async function bulkAssignAction(projectId: number, userIds: number[]): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await bulkAssignEmployeesToProject(session, projectId, userIds);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke tilføje medarbejdere" };
  }
  revalidateAssignmentPaths(projectId);
  notifyChange();
  return {};
}

export async function replaceAssignmentAction(projectId: number, fromUserId: number, toUserId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await replaceProjectAssignment(session, projectId, fromUserId, toUserId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke udskifte medarbejder" };
  }
  revalidateAssignmentPaths(projectId);
  notifyChange();
  return {};
}

export type ExtraWorkCaseHoursResult = {
  entries: { userId: number; userName: string; totalMinutes: number }[];
  totalMinutes: number;
  error?: string;
};

export async function getExtraWorkCaseHoursAction(caseId: number): Promise<ExtraWorkCaseHoursResult> {
  const session = await requireOwnerSession();
  try {
    return await getExtraWorkCaseHours(session, caseId);
  } catch (err) {
    return { entries: [], totalMinutes: 0, error: err instanceof Error ? err.message : "Kunne ikke hente timer" };
  }
}

/**
 * Scoped to the CASE's own current project, not whatever page the detail
 * dialog happens to be open from - a case can be visible on a page purely
 * via a secondary tag while its primary (and real tree of valid Bloks) is
 * elsewhere. Reusing the viewing page's own options there would offer the
 * wrong tree's Bloks and silently relocate the case into it on submit.
 */
export async function getExtraWorkLocationOptionsAction(caseProjectId: number): Promise<ExtraWorkLocationOptions | { error: string }> {
  const session = await requireOwnerSession();
  try {
    return await getExtraWorkLocationOptions(session, caseProjectId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke hente placering" };
  }
}
