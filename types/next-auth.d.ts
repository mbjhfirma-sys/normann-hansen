import NextAuth from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      email: string;
      name?: string | null;
      image?: string | null;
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
    id: number;
    role: "owner" | "carpenter";
  }
}
