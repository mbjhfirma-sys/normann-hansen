import { auth } from "@/auth";

export type AppSession = {
  user: {
    id: number;
    role: "owner" | "carpenter";
    name?: string | null;
    email?: string | null;
  };
};

export async function requireSession(): Promise<AppSession> {
  const session = await auth();
  if (!session?.user) {
    throw new Error("Not authenticated");
  }
  return session as AppSession;
}

export async function requireOwnerSession(): Promise<AppSession> {
  const session = await requireSession();
  if (session.user.role !== "owner") {
    throw new Error("Not authorized: owner role required");
  }
  return session;
}
