"use server";

import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { requireSession } from "@/lib/data/session";
import { markNotificationsRead } from "@/lib/data/notifications";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function markNotificationsReadAction() {
  const session = await requireSession();
  await markNotificationsRead(session);
  revalidatePath("/", "layout");
}
