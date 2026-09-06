import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  address: z.string().min(1, "Adresse er påkrævet"),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  parentProjectId: z.coerce.number().optional(),
});

export function parseCreateProjectInput(formData: FormData) {
  return createProjectSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    description: formData.get("description") || undefined,
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
    parentProjectId: formData.get("parentProjectId") || undefined,
  });
}

export const projectStatusSchema = z.enum(["planned", "active", "completed"]);

export function parseProjectStatusInput(formData: FormData) {
  return projectStatusSchema.safeParse(formData.get("status"));
}
