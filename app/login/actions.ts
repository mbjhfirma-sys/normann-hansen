"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export async function loginAction(formData: FormData): Promise<{ error?: string }> {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirect: false,
    });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Forkert brugernavn eller adgangskode." };
    }
    throw err;
  }
}
