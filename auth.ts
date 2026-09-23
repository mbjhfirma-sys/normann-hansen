/// <reference path="./types/next-auth.d.ts" />
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { normalizeUsername } from "@/lib/username";
import { registerLoginFailure, isLockedOut } from "@/lib/login-rate-limit";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: process.env.NODE_ENV === "development",
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Brugernavn", type: "text" },
        password: { label: "Adgangskode", type: "password" },
      },
      authorize: async (credentials) => {
        const rawUsername = credentials?.username as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!rawUsername || !password) return null;

        const username = normalizeUsername(rawUsername);
        if (isLockedOut(username)) return null;

        const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
        const valid = user ? await verifyPassword(password, user.passwordHash) : false;
        if (!user || !valid) {
          registerLoginFailure(username);
          return null;
        }

        return { id: user.id, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      // Re-read name/role from the DB on every request rather than only at
      // sign-in, so a profile edit (e.g. changing your display name) shows
      // up immediately instead of staying stale in the JWT until the next
      // login. This app is small enough (~10 users) that the extra
      // by-primary-key lookup per request is cheap.
      if (token.id) {
        const [dbUser] = await db
          .select({ name: users.name, role: users.role })
          .from(users)
          .where(eq(users.id, Number(token.id)))
          .limit(1);
        if (dbUser) {
          token.name = dbUser.name;
          token.role = dbUser.role;
        }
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
