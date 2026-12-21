import { z } from "zod";

export const createProjectSchema = z
  .object({
    name: z.string().min(1, "Navn er påkrævet"),
    // Optional here: a Etape/Blok created under a parent inherits the
    // parent's address (see lib/data/projects.ts createProject) unless the
    // owner gives it a different one - only a top-level project must have
    // its own.
    address: z.string().optional(),
    description: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    parentProjectId: z.coerce.number().optional(),
  })
  .refine((data) => data.parentProjectId != null || !!data.address?.trim(), {
    message: "Adresse er påkrævet",
    path: ["address"],
  });

export function parseCreateProjectInput(formData: FormData) {
  return createProjectSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address") || undefined,
    description: formData.get("description") || undefined,
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    parentProjectId: formData.get("parentProjectId") || undefined,
  });
}

export const updateProjectSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  address: z.string().min(1, "Adresse er påkrævet"),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export function parseUpdateProjectInput(formData: FormData) {
  return updateProjectSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    description: formData.get("description") || undefined,
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
  });
}

export const projectStatusSchema = z.enum(["planned", "active", "completed"]);

export function parseProjectStatusInput(formData: FormData) {
  return projectStatusSchema.safeParse(formData.get("status"));
}

export const updateProjectTargetSchema = z.object({
  targetHours: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== "" ? Number(v) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v > 0), { message: "Tidsmål skal være et positivt tal" }),
});

export function parseUpdateProjectTargetInput(formData: FormData) {
  return updateProjectTargetSchema.safeParse({
    targetHours: formData.get("targetHours") || undefined,
  });
}

export const createExtraWorkCaseSchema = z.object({
  projectId: z.coerce.number(),
  title: z.string().min(1, "Titel er påkrævet"),
  description: z.string().optional(),
  tagProjectIds: z.array(z.coerce.number()).default([]),
});

export function parseCreateExtraWorkCaseInput(formData: FormData) {
  return createExtraWorkCaseSchema.safeParse({
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    tagProjectIds: formData.getAll("tagProjectIds"),
    description: formData.get("description") || undefined,
  });
}

export const updateExtraWorkCaseLocationSchema = z.object({
  // .positive(), not bare z.coerce.number(): formData.get() returns null for
  // a missing field, and Number(null) is 0, not NaN - without this a missing
  // newProjectId would silently coerce to 0 and pass.
  newProjectId: z.coerce.number().positive("Vælg et projekt"),
  tagProjectIds: z.array(z.coerce.number()).default([]),
});

export function parseUpdateExtraWorkCaseLocationInput(formData: FormData) {
  return updateExtraWorkCaseLocationSchema.safeParse({
    newProjectId: formData.get("newProjectId"),
    tagProjectIds: formData.getAll("tagProjectIds"),
  });
}

export const updateExtraWorkCaseSchema = z.object({
  title: z.string().min(1, "Titel er påkrævet"),
  description: z.string().optional(),
});

export function parseUpdateExtraWorkCaseInput(formData: FormData) {
  return updateExtraWorkCaseSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
  });
}
