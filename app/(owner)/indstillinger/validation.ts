import { z } from "zod";

function optionalText() {
  return z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().optional());
}

export const companySettingsSchema = z.object({
  name: z.string().min(1, "Firmanavn er påkrævet"),
  cvr: optionalText(),
  address: optionalText(),
  logoUrl: optionalText(),
});

export function parseCompanySettingsInput(formData: FormData) {
  return companySettingsSchema.safeParse({
    name: formData.get("name"),
    cvr: formData.get("cvr"),
    address: formData.get("address"),
    logoUrl: formData.get("logoUrl"),
  });
}

export const workHoursSchema = z.object({
  weeklyHoursTarget: z.coerce.number().int().min(1, "Skal være mindst 1 time").max(80, "Skal være højst 80 timer"),
});

export function parseWorkHoursInput(formData: FormData) {
  return workHoursSchema.safeParse({
    weeklyHoursTarget: formData.get("weeklyHoursTarget"),
  });
}

export const bonusRateSchema = z.object({
  bonusRatePerHour: z.coerce.number().min(0, "Skal være mindst 0 kr").max(10000, "Skal være højst 10.000 kr"),
});

export function parseBonusRateInput(formData: FormData) {
  return bonusRateSchema.safeParse({
    bonusRatePerHour: formData.get("bonusRatePerHour"),
  });
}

export const ownProfileSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  username: z.string().min(1, "Brugernavn er påkrævet"),
  email: z.string().email("Ugyldig e-mailadresse"),
  phone: optionalText(),
});

export function parseOwnProfileInput(formData: FormData) {
  return ownProfileSchema.safeParse({
    name: formData.get("name"),
    username: formData.get("username"),
    email: formData.get("email"),
    phone: formData.get("phone"),
  });
}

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

export const externalContactSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  title: optionalText(),
  phone: optionalText(),
});

export function parseExternalContactInput(formData: FormData) {
  return externalContactSchema.safeParse({
    name: formData.get("name"),
    title: formData.get("title"),
    phone: formData.get("phone"),
  });
}
