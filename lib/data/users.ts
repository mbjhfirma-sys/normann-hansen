import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import type { AppSession } from "./session";

export async function listCarpenters(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
  return db.select().from(users).where(eq(users.role, "carpenter"));
}
