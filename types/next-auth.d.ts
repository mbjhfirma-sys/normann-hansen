import NextAuth, { type DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: number;
      role: "owner" | "carpenter";
    };
  }
  interface User {
    id: number;
    role: "owner" | "carpenter";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: number;
    role?: "owner" | "carpenter";
  }
}
