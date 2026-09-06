import { z } from "zod";

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Nuværende adgangskode er påkrævet"),
    newPassword: z.string().min(6, "Ny adgangskode skal være mindst 6 tegn"),
    confirmPassword: z.string().min(1, "Bekræft den nye adgangskode"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Adgangskoderne stemmer ikke overens",
    path: ["confirmPassword"],
  });

export function parseChangePasswordInput(formData: FormData) {
  return changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
}
