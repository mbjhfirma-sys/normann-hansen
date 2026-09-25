import { z } from "zod";

export const createCarpenterSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Brugernavn skal være mindst 3 tegn")
    .max(30, "Brugernavn må højst være 30 tegn")
    .regex(/^[a-z0-9_]+$/, "Brugernavn må kun indeholde bogstaver, tal og understreg"),
  password: z.string().min(6, "Adgangskode skal være mindst 6 tegn"),
});

export function parseCreateCarpenterInput(formData: FormData) {
  return createCarpenterSchema.safeParse({
    name: formData.get("name"),
    username: formData.get("username"),
    password: formData.get("password"),
  });
}

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(6, "Adgangskode skal være mindst 6 tegn"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Adgangskoderne stemmer ikke overens",
    path: ["confirmPassword"],
  });

export function parseResetPasswordInput(formData: FormData) {
  return resetPasswordSchema.safeParse({
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
}

export const updateUsernameSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Brugernavn skal være mindst 3 tegn")
    .max(30, "Brugernavn må højst være 30 tegn")
    .regex(/^[a-z0-9_]+$/, "Brugernavn må kun indeholde bogstaver, tal og understreg"),
});

export function parseUpdateUsernameInput(formData: FormData) {
  return updateUsernameSchema.safeParse({
    username: formData.get("username"),
  });
}
