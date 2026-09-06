"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProject } from "@/lib/data/projects";
import { parseCreateProjectInput } from "./validation";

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
