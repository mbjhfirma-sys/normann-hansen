import { z } from "zod";

export const createCarpenterSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  email: z.string().email("Ugyldig email"),
  password: z.string().min(6, "Adgangskode skal være mindst 6 tegn"),
});

export function parseCreateCarpenterInput(formData: FormData) {
  return createCarpenterSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
}
