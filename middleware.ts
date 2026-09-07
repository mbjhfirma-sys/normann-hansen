import { auth } from "@/auth";
import { NextResponse } from "next/server";

const OWNER_PREFIXES = [
  "/dashboard",
  "/kalender",
  "/projekter",
  "/medarbejdere",
  "/timer",
  "/materialer",
  "/indstillinger",
  "/beskeder",
];
const CARPENTER_PREFIXES = [
  "/hjem",
  "/mit-kalender",
  "/mine-projekter",
  "/mine-timer",
  "/mine-materialer",
  "/mine-beskeder",
  "/mine-kontakter",
  "/mine-indstillinger",
];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isOwnerRoute = OWNER_PREFIXES.some((p) => pathname.startsWith(p));
  const isCarpenterRoute = CARPENTER_PREFIXES.some((p) => pathname.startsWith(p));

  if (!req.auth) {
    if (pathname === "/login") return NextResponse.next();
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (isOwnerRoute && req.auth.user.role !== "owner") {
    return NextResponse.redirect(new URL("/hjem", req.url));
  }

  if (isCarpenterRoute && req.auth.user.role !== "carpenter") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg|logo.svg|login).*)"],
};
