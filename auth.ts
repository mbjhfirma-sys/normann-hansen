/// <reference path="./types/next-auth.d.ts" />
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Adgangskode", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (!user) return null;

        const valid = await verifyPassword(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      // NextAuth v5 type system limitation: Session.user is typed as a sealed object
      // that doesn't match our augmentation. We assert the fields directly on the object.
      // token.id round-trips through the JWT as a string even though it's set from a
      // numeric user.id above - Number() here does a real conversion, not just a cast,
      // since every session.user.id === x check downstream (e.g. DirectThread's isMine)
      // depends on it actually being a number, not just typed as one.
      Object.assign(session.user, {
        id: Number(token.id),
        role: token.role as "owner" | "carpenter",
      });
      return session;
    },
  },
});
