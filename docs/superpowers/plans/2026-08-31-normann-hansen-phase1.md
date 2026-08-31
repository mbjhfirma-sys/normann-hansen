# Normann & Hansen — Phase 1 (Owner Core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the auth/data foundation and the four Phase 1 owner screens (Dashboard, Calendar/Planning, Projects list, Project detail with all six tabs) for the Normann & Hansen workforce app.

**Architecture:** Next.js App Router app with a single centralized `lib/data/*.ts` layer that every page/server action goes through — no route ever queries the database directly. Auth.js (Credentials provider) issues a JWT session carrying `{ id, role }`; `middleware.ts` gates the `(owner)` route group by role. Neon Postgres via Drizzle ORM.

**Tech Stack:** Next.js 15 (App Router) + React 19 + TypeScript, Tailwind CSS 3, Drizzle ORM + `@neondatabase/serverless`, Auth.js v5 (`next-auth@beta`), `@vercel/blob`, Vitest + React Testing Library.

**Spec:** [docs/superpowers/specs/2026-08-31-normann-hansen-phase1-design.md](../specs/2026-08-31-normann-hansen-phase1-design.md)

## Global Constraints

- Node.js 20+; package manager is npm.
- Tailwind CSS **v3** (JS config file), not v4 — matches the token structure already established in the approved mockups.
- All user-facing copy is Danish, matching the exact strings used in the spec (e.g. "Godmorgen", "Dagens hold", "Nyt projekt").
- Product name everywhere is **Normann & Hansen** — never "Nordic Craft".
- Active color palette is restrained to the primary blue (`#003594` family) plus neutral surfaces and `error` red for genuine alerts only — no secondary/tertiary accent colors in Phase 1 UI.
- No project card, dashboard card, or table in Phase 1 shows financial/economic data.
- Every `lib/data/*.ts` function takes the caller's session as its first argument and enforces authorization itself; no page, layout, or server action queries Drizzle directly.
- All `.env.local` values (already provisioned: `DATABASE_URL`) stay out of git; `.gitignore` already covers this.

## File Structure

```
db/
  schema.ts          Drizzle table + enum definitions (all 8 tables)
  index.ts            Drizzle client (neon-http)
  seed.ts             Dev seed script (1 owner + 6 carpenters + sample data)
  test-helpers.ts      Fixture creation/cleanup for integration tests
lib/
  password.ts          bcrypt hash/verify
  calendar-week.ts      Pure date-math helpers for the weekly grid
  calendar-reassign.ts  Pure function computing a reassignment result
  data/
    session.ts          AppSession type, requireOwnerSession/requireSession
    users.ts             listCarpenters
    projects.ts           listProjects, getProjectDetail, createProject
    schedule.ts            getWeekSchedule, createScheduleEntry, moveScheduleEntry, deleteScheduleEntry
    time-entries.ts         getTodayTeamStatus, getProjectHours, deriveStatus
    tasks.ts                 listTasks, createTask, updateTaskStatus, reorderTasks
    photos.ts                 listProjectPhotos, createProjectPhoto
    documents.ts               listProjectDocuments, createProjectDocument
    notes.ts                    listProjectNotes, createProjectNote
auth.ts                Auth.js config (providers, callbacks)
middleware.ts           Role-based route gating
types/next-auth.d.ts     Session/User/JWT type augmentation
components/
  ui/                   Button, Card, Badge, Input, Avatar, Toast
  sidebar.tsx / top-app-bar.tsx
  dashboard/             SummaryCards, TeamStatusList, TodayProjects, NeedsAttention
  calendar/               WeekGrid, AssignmentBlock, AssignmentDialog
  projects/               ProjectCard, NewProjectDialog, TaskList, PhotoGallery,
                           PhotoUploadForm, DocumentList, NoteList
app/
  login/page.tsx
  kommer-snart/page.tsx   Placeholder for authenticated non-owner sessions
  api/auth/[...nextauth]/route.ts
  (owner)/
    layout.tsx             Sidebar + TopAppBar shell, owner-only guard
    dashboard/page.tsx
    kalender/page.tsx
    medarbejdere/page.tsx  Phase 1 stub ("Kommer snart")
    timer/page.tsx          Phase 1 stub ("Kommer snart")
    projekter/
      page.tsx               List
      actions.ts
      [id]/
        layout.tsx             Tabs nav
        page.tsx                Redirects to overblik
        overblik/page.tsx
        opgaver/page.tsx + actions.ts
        timer/page.tsx
        billeder/page.tsx + actions.ts
        dokumenter/page.tsx + actions.ts
        noter/page.tsx + actions.ts
```

Every `lib/data` module and its paired `*.test.ts` are created in the same task. Component tests live next to the component (`component.test.tsx`).

---

## Task 1: Project scaffold, Tailwind design tokens, root layout

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`, `tailwind.config.ts`, `app/layout.tsx`, `app/globals.css`, `app/page.tsx`

**Interfaces:**
- Consumes: nothing (first task)
- Produces: a running Next.js dev server with the Tailwind design tokens (`primary`, `surface-*`, `on-surface-*`, `error`, spacing scale, `headline-*`/`body-*`/`label-*` font-size utilities) available for every later task.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "normann-hansen",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "dotenv -e .env.local -- vitest run",
    "test:watch": "dotenv -e .env.local -- vitest",
    "db:generate": "dotenv -e .env.local -- drizzle-kit generate",
    "db:migrate": "dotenv -e .env.local -- drizzle-kit migrate",
    "db:seed": "dotenv -e .env.local -- tsx db/seed.ts"
  }
}
```

- [ ] **Step 2: Install core framework + styling dependencies**

Run:
```bash
npm install next@latest react@latest react-dom@latest
npm install -D typescript@latest @types/node@latest @types/react@latest @types/react-dom@latest
npm install -D tailwindcss@3 postcss autoprefixer
npm install -D eslint eslint-config-next
```

- [ ] **Step 3: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 4: Write `next.config.ts`, `next-env.d.ts`, `postcss.config.mjs`**

`next.config.ts`:
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
```

`next-env.d.ts`:
```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

`postcss.config.mjs`:
```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 5: Write `tailwind.config.ts` with the restrained design tokens**

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#003594",
        "on-primary": "#ffffff",
        "primary-container": "#004ac6",
        "on-primary-container": "#b8c8ff",
        "primary-fixed": "#dbe1ff",
        "on-primary-fixed-variant": "#003ea8",
        background: "#f8f9fa",
        "on-background": "#191c1d",
        surface: "#f8f9fa",
        "on-surface": "#191c1d",
        "on-surface-variant": "#434654",
        "surface-variant": "#e1e3e4",
        "surface-bright": "#f8f9fa",
        "surface-dim": "#d9dadb",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f3f4f5",
        "surface-container": "#edeeef",
        "surface-container-high": "#e7e8e9",
        "surface-container-highest": "#e1e3e4",
        outline: "#737686",
        "outline-variant": "#c3c6d6",
        error: "#ba1a1a",
        "on-error": "#ffffff",
        "error-container": "#ffdad6",
        "on-error-container": "#93000a",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "0.75rem",
        full: "9999px",
      },
      spacing: {
        gutter: "16px",
        base: "8px",
        "container-padding": "24px",
        "section-gap": "40px",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        display: ["48px", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "700" }],
        "headline-lg": ["32px", { lineHeight: "40px", letterSpacing: "-0.01em", fontWeight: "600" }],
        "headline-md": ["24px", { lineHeight: "32px", fontWeight: "600" }],
        "title-lg": ["18px", { lineHeight: "28px", fontWeight: "600" }],
        "body-lg": ["16px", { lineHeight: "24px", fontWeight: "400" }],
        "body-md": ["14px", { lineHeight: "20px", fontWeight: "400" }],
        "label-md": ["12px", { lineHeight: "16px", letterSpacing: "0.01em", fontWeight: "500" }],
      },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 6: Write `app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  @apply bg-background text-on-background font-sans antialiased;
}
```

- [ ] **Step 7: Write `app/layout.tsx` and a temporary `app/page.tsx`**

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Normann & Hansen",
  description: "Workforce and project management for Normann & Hansen",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="da" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// app/page.tsx — temporary; Task 3 replaces this with a real redirect to /login
export default function Home() {
  return <p className="p-container-padding">Normann & Hansen</p>;
}
```

- [ ] **Step 8: Verify the app builds and renders the design tokens**

Run: `npm run dev`
Expected: server starts on `http://localhost:3000`; visiting it shows "Normann & Hansen" styled with the `background`/`on-background` tokens (confirms Tailwind picked up the custom config). Stop the dev server (Ctrl+C).

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts next-env.d.ts postcss.config.mjs tailwind.config.ts app/
git commit -m "Scaffold Next.js app with restrained Tailwind design tokens"
```

---

## Task 2: Database schema, Neon connection, migration

**Files:**
- Create: `db/schema.ts`, `db/index.ts`, `drizzle.config.ts`

**Interfaces:**
- Consumes: `DATABASE_URL` from `.env.local` (already provisioned).
- Produces: `db` (Drizzle client) from `db/index.ts`; table objects `users`, `projects`, `projectAssignments`, `scheduleEntries`, `timeEntries`, `tasks`, `projectPhotos`, `projectDocuments`, `projectNotes` and enums `roleEnum`, `projectStatusEnum`, `timeEntryTypeEnum`, `taskStatusEnum` from `db/schema.ts`, all with the exact column names used by every later task.

- [ ] **Step 1: Install Drizzle + Neon driver + drizzle-kit + dotenv-cli**

```bash
npm install drizzle-orm @neondatabase/serverless
npm install -D drizzle-kit dotenv-cli tsx
```

- [ ] **Step 2: Write `db/schema.ts`**

```ts
import {
  pgTable,
  serial,
  text,
  timestamp,
  date,
  time,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["owner", "carpenter"]);
export const projectStatusEnum = pgEnum("project_status", ["planned", "active", "completed"]);
export const timeEntryTypeEnum = pgEnum("time_entry_type", ["work", "break"]);
export const taskStatusEnum = pgEnum("task_status", ["not_started", "in_progress", "completed"]);

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  avatarUrl: text("avatar_url"),
  phone: text("phone"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  description: text("description"),
  status: projectStatusEnum("status").notNull().default("planned"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projectAssignments = pgTable("project_assignments", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
});

export const scheduleEntries = pgTable("schedule_entries", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  date: date("date").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
});

export const timeEntries = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  projectId: integer("project_id").notNull().references(() => projects.id),
  type: timeEntryTypeEnum("type").notNull(),
  startedAt: timestamp("started_at").notNull(),
  endedAt: timestamp("ended_at"),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: text("title").notNull(),
  status: taskStatusEnum("status").notNull().default("not_started"),
  position: integer("position").notNull().default(0),
  assignedTo: integer("assigned_to").references(() => users.id),
});

export const projectPhotos = pgTable("project_photos", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  blobUrl: text("blob_url").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projectDocuments = pgTable("project_documents", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  uploadedBy: integer("uploaded_by").notNull().references(() => users.id),
  blobUrl: text("blob_url").notNull(),
  filename: text("filename").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projectNotes = pgTable("project_notes", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  userId: integer("user_id").notNull().references(() => users.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
```

- [ ] **Step 3: Write `db/index.ts`**

```ts
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle(sql, { schema });
```

- [ ] **Step 4: Write `drizzle.config.ts`**

```ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

- [ ] **Step 5: Generate and run the migration**

Run: `npm run db:generate`
Expected: a new SQL file appears under `drizzle/` describing all 9 tables/enums.

Run: `npm run db:migrate`
Expected: command completes without error; a `drizzle` migrations-tracking table and all 8 domain tables now exist in the Neon database.

- [ ] **Step 6: Verify tables exist**

Run:
```bash
npx tsx -e "import { db } from './db/index'; import { users } from './db/schema'; db.select().from(users).then(r => console.log('users table OK, rows:', r.length))"
```
Expected: prints `users table OK, rows: 0` with no error.

- [ ] **Step 7: Commit**

```bash
git add db/schema.ts db/index.ts drizzle.config.ts drizzle/ package.json package-lock.json
git commit -m "Add Drizzle schema for all Phase 1 tables and run initial migration"
```

---

## Task 3: Password hashing, Auth.js, role-gating middleware, login page

**Files:**
- Create: `lib/password.ts`, `auth.ts`, `types/next-auth.d.ts`, `middleware.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/login/page.tsx`, `app/login/actions.ts`, `app/kommer-snart/page.tsx`
- Modify: `app/page.tsx`
- Test: `lib/password.test.ts`

**Interfaces:**
- Consumes: `db`, `users` from Task 2.
- Produces: `hashPassword(password)`, `verifyPassword(password, hash)` from `lib/password.ts`; `auth`, `handlers`, `signIn`, `signOut` from `auth.ts`, usable by every later data-layer/session task.

- [ ] **Step 1: Install Auth.js and bcrypt**

```bash
npm install next-auth@beta bcryptjs
npm install -D @types/bcryptjs
```

- [ ] **Step 2: Write the failing test for password hashing**

```ts
// lib/password.test.ts
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies a correct password against its hash", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
  });
});
```

- [ ] **Step 3: Install and configure Vitest so the test can run**

```bash
npm install -D vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom
```

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
```

`vitest.setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

Run: `npm run test`
Expected: FAIL — `lib/password.ts` does not exist yet.

- [ ] **Step 4: Write `lib/password.ts`**

```ts
import bcrypt from "bcryptjs";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS (2 tests).

- [ ] **Step 6: Write `types/next-auth.d.ts`**

```ts
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: number;
      role: "owner" | "carpenter";
    } & DefaultSession["user"];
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
```

- [ ] **Step 7: Write `auth.ts`**

```ts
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
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
});
```

- [ ] **Step 8: Write the auth API route**

```ts
// app/api/auth/[...nextauth]/route.ts
import { handlers } from "@/auth";

export const { GET, POST } = handlers;
```

- [ ] **Step 9: Write `middleware.ts`**

```ts
import { auth } from "@/auth";
import { NextResponse } from "next/server";

const OWNER_PREFIXES = ["/dashboard", "/kalender", "/projekter", "/medarbejdere", "/timer"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isOwnerRoute = OWNER_PREFIXES.some((p) => pathname.startsWith(p));

  if (!req.auth) {
    if (pathname === "/login") return NextResponse.next();
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (isOwnerRoute && req.auth.user.role !== "owner") {
    return NextResponse.redirect(new URL("/kommer-snart", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|login).*)"],
};
```

- [ ] **Step 10: Write the login page and its server action**

```ts
// app/login/actions.ts
"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export async function loginAction(formData: FormData): Promise<{ error?: string }> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/dashboard",
    });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      return { error: "Forkert email eller adgangskode." };
    }
    throw err;
  }
}
```

```tsx
// app/login/page.tsx
"use client";

import { useState } from "react";
import { loginAction } from "./actions";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-container-padding">
      <form
        className="w-full max-w-sm bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding space-y-4"
        action={async (formData) => {
          const result = await loginAction(formData);
          if (result.error) setError(result.error);
        }}
      >
        <h1 className="font-headline-md text-headline-md text-on-surface">Normann &amp; Hansen</h1>
        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Email</label>
          <input
            name="email"
            type="email"
            required
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adgangskode</label>
          <input
            name="password"
            type="password"
            required
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary"
          />
        </div>
        {error && <p className="font-body-md text-body-md text-error">{error}</p>}
        <button
          type="submit"
          className="w-full bg-primary text-on-primary rounded-lg py-2 font-title-lg text-title-lg"
        >
          Log ind
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 11: Write the placeholder page for authenticated non-owner sessions**

```tsx
// app/kommer-snart/page.tsx
export default function KommerSnartPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-container-padding text-center">
      <div>
        <h1 className="font-headline-md text-headline-md text-on-surface mb-2">Kommer snart</h1>
        <p className="font-body-lg text-body-lg text-on-surface-variant">
          Medarbejder-appen er ikke klar endnu.
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 12: Replace the temporary home page with a redirect**

```tsx
// app/page.tsx
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/login");
}
```

- [ ] **Step 13: Manually verify the login flow**

Run: `npm run dev`, visit `http://localhost:3000` — expect an immediate redirect to `/login` and the login form to render with the design tokens. (There are no users yet, so a real sign-in attempt isn't possible until Task 4's seed script runs — that's expected.)

- [ ] **Step 14: Commit**

```bash
git add lib/password.ts lib/password.test.ts vitest.config.ts vitest.setup.ts auth.ts types/next-auth.d.ts middleware.ts app/api/auth app/login app/kommer-snart app/page.tsx package.json package-lock.json
git commit -m "Add Auth.js credentials login, role-gating middleware, and login page"
```

## Task 4: Seed script (1 owner + 6 carpenters + sample data)

**Files:**
- Create: `db/seed.ts`

**Interfaces:**
- Consumes: `db`, all tables from Task 2, `hashPassword` from Task 3.
- Produces: a repeatable dev database reset so every later task (and manual QA) has realistic data to render against — owner "Martin", six named carpenters, three projects, today's schedule/time entries, and a task list on one project.

- [ ] **Step 1: Write `db/seed.ts`**

```ts
import { db } from "./index";
import { users, projects, projectAssignments, scheduleEntries, timeEntries, tasks } from "./schema";
import { hashPassword } from "@/lib/password";

async function main() {
  console.log("Seeding database...");

  await db.delete(timeEntries);
  await db.delete(scheduleEntries);
  await db.delete(tasks);
  await db.delete(projectAssignments);
  await db.delete(projects);
  await db.delete(users);

  const ownerPasswordHash = await hashPassword("owner123");
  const carpenterPasswordHash = await hashPassword("carpenter123");

  const [martin] = await db
    .insert(users)
    .values({ name: "Martin", email: "martin@normann-hansen.dk", passwordHash: ownerPasswordHash, role: "owner" })
    .returning();

  const carpentersData = [
    { name: "Mads Jensen", email: "mads.jensen@normann-hansen.dk" },
    { name: "Peter Hansen", email: "peter.hansen@normann-hansen.dk" },
    { name: "Jonas Nielsen", email: "jonas.nielsen@normann-hansen.dk" },
    { name: "Anders Larsen", email: "anders.larsen@normann-hansen.dk" },
    { name: "Thomas Berg", email: "thomas.berg@normann-hansen.dk" },
    { name: "Lars Moller", email: "lars.moller@normann-hansen.dk" },
  ];

  const carpenters = [];
  for (const c of carpentersData) {
    const [row] = await db
      .insert(users)
      .values({ name: c.name, email: c.email, passwordHash: carpenterPasswordHash, role: "carpenter" })
      .returning();
    carpenters.push(row);
  }
  const [mads, peter, jonas, anders, thomas, lars] = carpenters;

  const [strandvej] = await db
    .insert(projects)
    .values({ name: "Nyt tag", address: "Strandvej 42, 2100 København", status: "active", startDate: "2026-08-24", endDate: "2026-09-04" })
    .returning();
  const [koegevej] = await db
    .insert(projects)
    .values({ name: "Ny terrasse", address: "Køgevej 18, 2100 København", status: "active", startDate: "2026-08-20", endDate: "2026-08-29" })
    .returning();
  const [industrivej] = await db
    .insert(projects)
    .values({ name: "Service", address: "Industrivej 7, 2100 København", status: "planned", startDate: "2026-09-01" })
    .returning();

  await db.insert(projectAssignments).values([
    { projectId: strandvej.id, userId: mads.id },
    { projectId: strandvej.id, userId: jonas.id },
    { projectId: koegevej.id, userId: peter.id },
    { projectId: koegevej.id, userId: anders.id },
    { projectId: industrivej.id, userId: thomas.id },
    { projectId: industrivej.id, userId: lars.id },
  ]);

  const today = new Date().toISOString().slice(0, 10);
  await db.insert(scheduleEntries).values([
    { projectId: strandvej.id, userId: mads.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: strandvej.id, userId: jonas.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: koegevej.id, userId: peter.id, date: today, startTime: "07:00", endTime: "15:00" },
    { projectId: koegevej.id, userId: anders.id, date: today, startTime: "07:00", endTime: "15:00" },
  ]);

  const now = new Date();
  const sevenOhTwo = new Date(now);
  sevenOhTwo.setHours(7, 2, 0, 0);
  const sixFiftyEight = new Date(now);
  sixFiftyEight.setHours(6, 58, 0, 0);
  await db.insert(timeEntries).values([
    { userId: mads.id, projectId: strandvej.id, type: "work", startedAt: sevenOhTwo },
    { userId: peter.id, projectId: koegevej.id, type: "work", startedAt: sixFiftyEight },
  ]);

  const jonasStart = new Date(now);
  jonasStart.setHours(7, 1, 0, 0);
  const jonasBreakStart = new Date(now);
  jonasBreakStart.setHours(10, 0, 0, 0);
  await db.insert(timeEntries).values([
    { userId: jonas.id, projectId: strandvej.id, type: "work", startedAt: jonasStart, endedAt: jonasBreakStart },
    { userId: jonas.id, projectId: strandvej.id, type: "break", startedAt: jonasBreakStart },
  ]);

  await db.insert(tasks).values([
    { projectId: strandvej.id, title: "Demonter eksisterende tag", status: "completed", position: 0 },
    { projectId: strandvej.id, title: "Monter undertag", status: "in_progress", position: 1 },
    { projectId: strandvej.id, title: "Monter afstandslister", status: "not_started", position: 2 },
    { projectId: strandvej.id, title: "Lægt tag", status: "not_started", position: 3 },
    { projectId: strandvej.id, title: "Monter tagsten", status: "not_started", position: 4 },
  ]);

  console.log("Seed complete.");
  console.log("  Owner login:     martin@normann-hansen.dk / owner123");
  console.log("  Carpenter login: mads.jensen@normann-hansen.dk / carpenter123");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
```

- [ ] **Step 2: Run the seed script and verify**

Run: `npm run db:seed`
Expected: prints "Seed complete." with the two login lines, no errors.

Run:
```bash
npx tsx -e "import { db } from './db/index'; import { users, projects } from './db/schema'; Promise.all([db.select().from(users), db.select().from(projects)]).then(([u,p]) => console.log('users:', u.length, 'projects:', p.length))"
```
Expected: `users: 7 projects: 3`.

- [ ] **Step 3: Commit**

```bash
git add db/seed.ts
git commit -m "Add dev seed script: 1 owner, 6 carpenters, 3 projects, sample schedule/time/task data"
```

---

## Task 5: Data layer — session helpers, carpenters roster, projects

**Files:**
- Create: `lib/data/session.ts`, `lib/data/users.ts`, `lib/data/projects.ts`, `db/test-helpers.ts`
- Test: `lib/data/projects.test.ts`

**Interfaces:**
- Consumes: `db`, `auth` (Task 3), `users`/`projects`/`projectAssignments` tables (Task 2).
- Produces: `AppSession` type and `requireOwnerSession()`, `requireSession()` from `lib/data/session.ts` — every later `lib/data` module imports `AppSession` from here; `listCarpenters(session)` from `lib/data/users.ts`; `listProjects(session)`, `getProjectDetail(session, projectId)`, `createProject(session, data)` from `lib/data/projects.ts`; `createTestUser`, `createTestProject`, `deleteTestUser`, `deleteTestProject` from `db/test-helpers.ts` — every later integration test uses these for fixtures.

- [ ] **Step 1: Write `db/test-helpers.ts`**

```ts
import { eq } from "drizzle-orm";
import { db } from "./index";
import { users, projects } from "./schema";
import { hashPassword } from "@/lib/password";

export async function createTestUser(overrides: Partial<{ name: string; role: "owner" | "carpenter" }> = {}) {
  const suffix = Math.random().toString(36).slice(2, 10);
  const [user] = await db
    .insert(users)
    .values({
      name: overrides.name ?? `Test User ${suffix}`,
      email: `test-${suffix}@example.com`,
      passwordHash: await hashPassword("test-password"),
      role: overrides.role ?? "carpenter",
    })
    .returning();
  return user;
}

export async function createTestProject(overrides: Partial<{ name: string; address: string }> = {}) {
  const [project] = await db
    .insert(projects)
    .values({
      name: overrides.name ?? "Test Project",
      address: overrides.address ?? "Test Address 1",
      status: "active",
    })
    .returning();
  return project;
}

export async function deleteTestUser(id: number) {
  await db.delete(users).where(eq(users.id, id));
}

export async function deleteTestProject(id: number) {
  await db.delete(projects).where(eq(projects.id, id));
}
```

- [ ] **Step 2: Write `lib/data/session.ts`**

```ts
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
```

- [ ] **Step 3: Write the failing test for `listProjects` permission enforcement**

```ts
// lib/data/projects.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { listProjects, createProject } from "./projects";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  await Promise.all(cleanupProjects.splice(0).map(deleteTestProject));
  await Promise.all(cleanupUsers.splice(0).map(deleteTestUser));
});

function sessionFor(user: { id: number; role: "owner" | "carpenter" }): AppSession {
  return { user: { id: user.id, role: user.role } };
}

describe("listProjects", () => {
  it("returns projects for an owner session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject({ name: "Integration Test Project" });
    cleanupProjects.push(project.id);

    const result = await listProjects(sessionFor(owner));
    expect(result.some((p) => p.id === project.id)).toBe(true);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(listProjects(sessionFor(carpenter))).rejects.toThrow("Not authorized");
  });
});

describe("createProject", () => {
  it("creates a project for an owner session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const project = await createProject(sessionFor(owner), {
      name: "New Roof",
      address: "Testvej 1, 1000 Test",
    });
    cleanupProjects.push(project.id);

    expect(project.name).toBe("New Roof");
    expect(project.status).toBe("planned");
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      createProject(sessionFor(carpenter), { name: "New Roof", address: "Testvej 1, 1000 Test" })
    ).rejects.toThrow("Not authorized");
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/data/projects.ts` does not exist yet.

- [ ] **Step 5: Write `lib/data/projects.ts`**

```ts
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, projectAssignments } from "@/db/schema";
import type { AppSession } from "./session";

export async function listProjects(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
  return db.select().from(projects);
}

export async function getProjectDetail(session: AppSession, projectId: number) {
  if (session.user.role !== "owner") {
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, session.user.id)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw new Error("Project not found");
  return project;
}

export async function createProject(
  session: AppSession,
  data: { name: string; address: string; description?: string; startDate?: string; endDate?: string }
) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
  const [project] = await db
    .insert(projects)
    .values({
      name: data.name,
      address: data.address,
      description: data.description,
      startDate: data.startDate,
      endDate: data.endDate,
    })
    .returning();
  return project;
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS (4 tests in `projects.test.ts`, plus the 2 from Task 3).

- [ ] **Step 7: Write `lib/data/users.ts`**

```ts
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
```

- [ ] **Step 8: Commit**

```bash
git add db/test-helpers.ts lib/data/session.ts lib/data/users.ts lib/data/projects.ts lib/data/projects.test.ts
git commit -m "Add session helpers and permission-enforced projects/users data layer"
```

## Task 6: Data layer — weekly schedule (calendar planning)

**Files:**
- Create: `lib/data/schedule.ts`
- Test: `lib/data/schedule.test.ts`

**Interfaces:**
- Consumes: `AppSession` (Task 5), `scheduleEntries`/`projects`/`users` tables (Task 2), `createTestUser`/`createTestProject` (Task 5).
- Produces: `getWeekSchedule(session, weekStart: string)` → `{ id, projectId, projectName, userId, userName, date, startTime, endTime }[]`; `createScheduleEntry(session, data)`; `moveScheduleEntry(session, entryId, changes)`; `deleteScheduleEntry(session, entryId)`. Task 20/21 (calendar screens) call these directly.

- [ ] **Step 1: Write the failing test**

```ts
// lib/data/schedule.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { getWeekSchedule, createScheduleEntry, moveScheduleEntry, deleteScheduleEntry } from "./schedule";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  await Promise.all(cleanupProjects.splice(0).map(deleteTestProject));
  await Promise.all(cleanupUsers.splice(0).map(deleteTestUser));
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("schedule data layer", () => {
  it("creates, lists within week range, moves, and deletes a schedule entry", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const entry = await createScheduleEntry(ownerSession(owner.id), {
      projectId: project.id,
      userId: carpenter.id,
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });

    const week = await getWeekSchedule(ownerSession(owner.id), "2026-09-07");
    expect(week.some((e) => e.id === entry.id && e.projectName === project.name)).toBe(true);

    const outsideWeek = await getWeekSchedule(ownerSession(owner.id), "2026-09-14");
    expect(outsideWeek.some((e) => e.id === entry.id)).toBe(false);

    const moved = await moveScheduleEntry(ownerSession(owner.id), entry.id, { date: "2026-09-08" });
    expect(moved.date).toBe("2026-09-08");

    await deleteScheduleEntry(ownerSession(owner.id), entry.id);
    const afterDelete = await getWeekSchedule(ownerSession(owner.id), "2026-09-07");
    expect(afterDelete.some((e) => e.id === entry.id)).toBe(false);
  });

  it("rejects a carpenter session on every function", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(getWeekSchedule(carpenterSession(carpenter.id), "2026-09-07")).rejects.toThrow("Not authorized");
    await expect(
      createScheduleEntry(carpenterSession(carpenter.id), {
        projectId: project.id,
        userId: carpenter.id,
        date: "2026-09-07",
        startTime: "07:00",
        endTime: "15:00",
      })
    ).rejects.toThrow("Not authorized");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/data/schedule.ts` does not exist yet.

- [ ] **Step 3: Write `lib/data/schedule.ts`**

```ts
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { scheduleEntries, projects, users } from "@/db/schema";
import type { AppSession } from "./session";

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function getWeekSchedule(session: AppSession, weekStart: string) {
  requireOwner(session);
  const weekEnd = addDays(weekStart, 6);

  return db
    .select({
      id: scheduleEntries.id,
      projectId: scheduleEntries.projectId,
      projectName: projects.name,
      userId: scheduleEntries.userId,
      userName: users.name,
      date: scheduleEntries.date,
      startTime: scheduleEntries.startTime,
      endTime: scheduleEntries.endTime,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .innerJoin(users, eq(scheduleEntries.userId, users.id))
    .where(and(gte(scheduleEntries.date, weekStart), lte(scheduleEntries.date, weekEnd)));
}

export async function createScheduleEntry(
  session: AppSession,
  data: { projectId: number; userId: number; date: string; startTime: string; endTime: string }
) {
  requireOwner(session);
  const [entry] = await db.insert(scheduleEntries).values(data).returning();
  return entry;
}

export async function moveScheduleEntry(
  session: AppSession,
  entryId: number,
  changes: Partial<{ userId: number; date: string; startTime: string; endTime: string }>
) {
  requireOwner(session);
  const [entry] = await db.update(scheduleEntries).set(changes).where(eq(scheduleEntries.id, entryId)).returning();
  if (!entry) throw new Error("Schedule entry not found");
  return entry;
}

export async function deleteScheduleEntry(session: AppSession, entryId: number) {
  requireOwner(session);
  await db.delete(scheduleEntries).where(eq(scheduleEntries.id, entryId));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/data/schedule.ts lib/data/schedule.test.ts
git commit -m "Add weekly schedule data layer for calendar planning"
```

---

## Task 7: Data layer — today's team status and project hours

**Files:**
- Create: `lib/data/time-entries.ts`
- Test: `lib/data/time-entries.test.ts`

**Interfaces:**
- Consumes: `AppSession` (Task 5), `timeEntries`/`scheduleEntries`/`users`/`projectAssignments` tables (Task 2), `listCarpenters` (Task 5).
- Produces: `deriveStatus(params)` → `"working" | "on_break" | "not_started" | "finished" | "absent"` (pure, exported for direct unit testing); `getTodayTeamStatus(session)` → `{ user: {id,name,avatarUrl}, status, currentProjectName: string | null, startTime: string | null }[]` — Task 12 (Dashboard) consumes this directly; `getProjectHours(session, projectId, weekStart?: string)` → `{ userId, userName, totalMinutes }[]` plus a grand total — Task 16 (project Timer tab) consumes this.

- [ ] **Step 1: Write the failing test for `deriveStatus` (pure function, no DB)**

```ts
// lib/data/time-entries.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { deriveStatus, getTodayTeamStatus, getProjectHours } from "./time-entries";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { createScheduleEntry, deleteScheduleEntry } from "./schedule";
import { db } from "@/db";
import { timeEntries } from "@/db/schema";
import type { AppSession } from "./session";

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}

describe("deriveStatus", () => {
  const now = new Date("2026-09-07T10:00:00Z");

  it("is not_started with no entries and no schedule", () => {
    expect(deriveStatus({ now, scheduledStart: null, todayEntries: [] })).toBe("not_started");
  });

  it("is working when the latest entry is open work", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [{ type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: null }],
    });
    expect(status).toBe("working");
  });

  it("is on_break when the latest entry is open break", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [
        { type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: new Date("2026-09-07T09:00:00Z") },
        { type: "break", startedAt: new Date("2026-09-07T09:00:00Z"), endedAt: null },
      ],
    });
    expect(status).toBe("on_break");
  });

  it("is finished when the latest entry is closed", () => {
    const status = deriveStatus({
      now,
      scheduledStart: "07:00:00",
      todayEntries: [{ type: "work", startedAt: new Date("2026-09-07T07:00:00Z"), endedAt: new Date("2026-09-07T09:30:00Z") }],
    });
    expect(status).toBe("finished");
  });

  it("is absent when scheduled more than 2 hours ago with no entries", () => {
    const status = deriveStatus({ now, scheduledStart: "07:00:00", todayEntries: [] });
    expect(status).toBe("absent");
  });
});

describe("getTodayTeamStatus / getProjectHours", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];
  const cleanupEntries: number[] = [];

  afterEach(async () => {
    if (cleanupEntries.length) {
      await db.delete(timeEntries);
      cleanupEntries.splice(0);
    }
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("includes a carpenter with an open work entry as working, and totals project hours", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const startedAt = new Date();
    startedAt.setHours(startedAt.getHours() - 1);
    const [entry] = await db
      .insert(timeEntries)
      .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt })
      .returning();
    cleanupEntries.push(entry.id);

    const status = await getTodayTeamStatus(ownerSession(owner.id));
    const row = status.find((s) => s.user.id === carpenter.id);
    expect(row?.status).toBe("working");
    expect(row?.currentProjectName).toBe(project.name);

    const hours = await getProjectHours(ownerSession(owner.id), project.id);
    const carpenterHours = hours.entries.find((h) => h.userId === carpenter.id);
    expect(carpenterHours?.totalMinutes).toBeGreaterThanOrEqual(59);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/data/time-entries.ts` does not exist yet.

- [ ] **Step 3: Write `lib/data/time-entries.ts`**

```ts
import { and, eq, gte, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { timeEntries, projectAssignments, projects, users, scheduleEntries } from "@/db/schema";
import type { AppSession } from "./session";

export type TeamMemberStatus = "working" | "on_break" | "not_started" | "finished" | "absent";

export function deriveStatus(params: {
  now: Date;
  scheduledStart: string | null;
  todayEntries: { type: "work" | "break"; startedAt: Date; endedAt: Date | null }[];
}): TeamMemberStatus {
  const { now, scheduledStart, todayEntries } = params;

  if (todayEntries.length > 0) {
    const latest = [...todayEntries].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];
    if (latest.endedAt === null) {
      return latest.type === "work" ? "working" : "on_break";
    }
    return "finished";
  }

  if (scheduledStart) {
    const [hours, minutes] = scheduledStart.split(":").map(Number);
    const scheduledDate = new Date(now);
    scheduledDate.setHours(hours, minutes, 0, 0);
    const twoHoursMs = 2 * 60 * 60 * 1000;
    if (now.getTime() - scheduledDate.getTime() > twoHoursMs) {
      return "absent";
    }
  }

  return "not_started";
}

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

function startOfToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getTodayTeamStatus(session: AppSession) {
  requireOwner(session);
  const today = startOfToday();
  const now = new Date();

  const carpenters = await db.select().from(users).where(eq(users.role, "carpenter"));

  const todaySchedule = await db
    .select({
      userId: scheduleEntries.userId,
      startTime: scheduleEntries.startTime,
      projectName: projects.name,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(eq(scheduleEntries.date, today));

  const todayStart = new Date(today + "T00:00:00");
  const todayEnd = new Date(today + "T23:59:59");
  const todayEntries = await db
    .select()
    .from(timeEntries)
    .where(and(gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));

  return carpenters.map((carpenter) => {
    const schedule = todaySchedule.find((s) => s.userId === carpenter.id);
    const entries = todayEntries
      .filter((e) => e.userId === carpenter.id)
      .map((e) => ({ type: e.type, startedAt: e.startedAt, endedAt: e.endedAt }));

    const status = deriveStatus({
      now,
      scheduledStart: schedule?.startTime ?? null,
      todayEntries: entries,
    });

    const openEntry = entries.find((e) => e.endedAt === null);

    return {
      user: { id: carpenter.id, name: carpenter.name, avatarUrl: carpenter.avatarUrl },
      status,
      currentProjectName: schedule?.projectName ?? null,
      startTime: openEntry ? openEntry.startedAt.toISOString().slice(11, 16) : null,
    };
  });
}

export async function getProjectHours(session: AppSession, projectId: number, weekStart?: string) {
  if (session.user.role !== "owner") {
    const [assignment] = await db
      .select()
      .from(projectAssignments)
      .where(and(eq(projectAssignments.projectId, projectId), eq(projectAssignments.userId, session.user.id)))
      .limit(1);
    if (!assignment) throw new Error("Not authorized");
  }

  const conditions = [eq(timeEntries.projectId, projectId), eq(timeEntries.type, "work"), isNotNull(timeEntries.endedAt)];
  if (weekStart) {
    const start = new Date(weekStart + "T00:00:00Z");
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 7);
    conditions.push(gte(timeEntries.startedAt, start), lte(timeEntries.startedAt, end));
  }

  const rows = await db
    .select({
      userId: timeEntries.userId,
      userName: users.name,
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .where(and(...conditions));

  const byUser = new Map<number, { userId: number; userName: string; totalMinutes: number }>();
  for (const row of rows) {
    if (!row.endedAt) continue;
    const minutes = (row.endedAt.getTime() - row.startedAt.getTime()) / 60000;
    const existing = byUser.get(row.userId);
    if (existing) {
      existing.totalMinutes += minutes;
    } else {
      byUser.set(row.userId, { userId: row.userId, userName: row.userName, totalMinutes: minutes });
    }
  }

  const entries = [...byUser.values()];
  const totalMinutes = entries.reduce((sum, e) => sum + e.totalMinutes, 0);
  return { entries, totalMinutes };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts
git commit -m "Add status-derivation and project-hours data layer"
```

## Task 8: Data layer — project tasks

**Files:**
- Create: `lib/data/tasks.ts`
- Test: `lib/data/tasks.test.ts`

**Interfaces:**
- Consumes: `AppSession` (Task 5), `getProjectDetail` (Task 5) for permission delegation, `tasks` table (Task 2).
- Produces: `listTasks(session, projectId)`, `createTask(session, projectId, title)`, `updateTaskStatus(session, taskId, status)`, `reorderTasks(session, projectId, orderedIds: number[])` — Task 15 (Opgaver tab) consumes all four.

- [ ] **Step 1: Write the failing test**

```ts
// lib/data/tasks.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { listTasks, createTask, updateTaskStatus, reorderTasks } from "./tasks";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("tasks data layer", () => {
  it("creates tasks with sequential positions, updates status, and reorders", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const first = await createTask(ownerSession(owner.id), project.id, "Demonter tag");
    const second = await createTask(ownerSession(owner.id), project.id, "Monter undertag");
    expect(first.position).toBe(0);
    expect(second.position).toBe(1);

    const updated = await updateTaskStatus(ownerSession(owner.id), first.id, "completed");
    expect(updated.status).toBe("completed");

    const reordered = await reorderTasks(ownerSession(owner.id), project.id, [second.id, first.id]);
    expect(reordered.map((t) => t.id)).toEqual([second.id, first.id]);
  });

  it("rejects a carpenter not assigned to the project from listing tasks", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await createTask(ownerSession(owner.id), project.id, "Demonter tag");

    await expect(listTasks(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/data/tasks.ts` does not exist yet.

- [ ] **Step 3: Write `lib/data/tasks.ts`**

```ts
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

function requireOwner(session: AppSession) {
  if (session.user.role !== "owner") {
    throw new Error("Not authorized");
  }
}

export async function listTasks(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.position));
}

export async function createTask(session: AppSession, projectId: number, title: string) {
  requireOwner(session);
  const existing = await db.select().from(tasks).where(eq(tasks.projectId, projectId));
  const position = existing.length;
  const [task] = await db.insert(tasks).values({ projectId, title, position }).returning();
  return task;
}

export async function updateTaskStatus(
  session: AppSession,
  taskId: number,
  status: "not_started" | "in_progress" | "completed"
) {
  requireOwner(session);
  const [task] = await db.update(tasks).set({ status }).where(eq(tasks.id, taskId)).returning();
  if (!task) throw new Error("Task not found");
  return task;
}

export async function reorderTasks(session: AppSession, projectId: number, orderedIds: number[]) {
  requireOwner(session);
  await Promise.all(orderedIds.map((id, index) => db.update(tasks).set({ position: index }).where(eq(tasks.id, id))));
  return db.select().from(tasks).where(eq(tasks.projectId, projectId)).orderBy(asc(tasks.position));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/data/tasks.ts lib/data/tasks.test.ts
git commit -m "Add project tasks data layer"
```

---

## Task 9: Data layer — project photos, documents, notes

**Files:**
- Create: `lib/data/photos.ts`, `lib/data/documents.ts`, `lib/data/notes.ts`
- Test: `lib/data/project-content.test.ts`

**Interfaces:**
- Consumes: `AppSession`, `getProjectDetail` (Task 5), `projectPhotos`/`projectDocuments`/`projectNotes`/`users` tables (Task 2).
- Produces: `listProjectPhotos(session, projectId)`, `createProjectPhoto(session, projectId, {blobUrl, note?})` — Task 17 consumes both; `listProjectDocuments(session, projectId)`, `createProjectDocument(session, projectId, {blobUrl, filename})` — Task 18 consumes both; `listProjectNotes(session, projectId)` (returns rows joined with author name), `createProjectNote(session, projectId, body)` — Task 19 consumes both.

- [ ] **Step 1: Write the failing test**

```ts
// lib/data/project-content.test.ts
import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { listProjectPhotos, createProjectPhoto } from "./photos";
import { listProjectDocuments, createProjectDocument } from "./documents";
import { listProjectNotes, createProjectNote } from "./notes";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("project content data layer", () => {
  it("creates and lists photos, documents, and notes for an authorized session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await createProjectPhoto(ownerSession(owner.id), project.id, { blobUrl: "https://blob.test/photo.jpg", note: "Gavl" });
    const photos = await listProjectPhotos(ownerSession(owner.id), project.id);
    expect(photos).toHaveLength(1);
    expect(photos[0].note).toBe("Gavl");

    await createProjectDocument(ownerSession(owner.id), project.id, { blobUrl: "https://blob.test/doc.pdf", filename: "tegning.pdf" });
    const documents = await listProjectDocuments(ownerSession(owner.id), project.id);
    expect(documents).toHaveLength(1);
    expect(documents[0].filename).toBe("tegning.pdf");

    await createProjectNote(ownerSession(owner.id), project.id, "Der mangler 6 stk. 45x195.");
    const notes = await listProjectNotes(ownerSession(owner.id), project.id);
    expect(notes).toHaveLength(1);
    expect(notes[0].userName).toBe(owner.name);
  });

  it("rejects a carpenter not assigned to the project", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(listProjectPhotos(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
    await expect(listProjectDocuments(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
    await expect(listProjectNotes(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — none of the three modules exist yet.

- [ ] **Step 3: Write `lib/data/photos.ts`**

```ts
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectPhotos } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectPhotos(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(projectPhotos).where(eq(projectPhotos.projectId, projectId));
}

export async function createProjectPhoto(
  session: AppSession,
  projectId: number,
  data: { blobUrl: string; note?: string }
) {
  await getProjectDetail(session, projectId);
  const [photo] = await db
    .insert(projectPhotos)
    .values({ projectId, userId: session.user.id, blobUrl: data.blobUrl, note: data.note })
    .returning();
  return photo;
}
```

- [ ] **Step 4: Write `lib/data/documents.ts`**

```ts
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectDocuments } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectDocuments(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db.select().from(projectDocuments).where(eq(projectDocuments.projectId, projectId));
}

export async function createProjectDocument(
  session: AppSession,
  projectId: number,
  data: { blobUrl: string; filename: string }
) {
  await getProjectDetail(session, projectId);
  const [document] = await db
    .insert(projectDocuments)
    .values({ projectId, uploadedBy: session.user.id, blobUrl: data.blobUrl, filename: data.filename })
    .returning();
  return document;
}
```

- [ ] **Step 5: Write `lib/data/notes.ts`**

```ts
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { projectNotes, users } from "@/db/schema";
import type { AppSession } from "./session";
import { getProjectDetail } from "./projects";

export async function listProjectNotes(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({
      id: projectNotes.id,
      body: projectNotes.body,
      createdAt: projectNotes.createdAt,
      userId: projectNotes.userId,
      userName: users.name,
    })
    .from(projectNotes)
    .innerJoin(users, eq(projectNotes.userId, users.id))
    .where(eq(projectNotes.projectId, projectId));
}

export async function createProjectNote(session: AppSession, projectId: number, body: string) {
  await getProjectDetail(session, projectId);
  const [note] = await db.insert(projectNotes).values({ projectId, userId: session.user.id, body }).returning();
  return note;
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add lib/data/photos.ts lib/data/documents.ts lib/data/notes.ts lib/data/project-content.test.ts
git commit -m "Add project photos, documents, and notes data layer"
```

## Task 10: UI primitives — Button, Card, Badge, Input, Avatar, Toast

**Files:**
- Create: `components/ui/button.tsx`, `components/ui/card.tsx`, `components/ui/badge.tsx`, `components/ui/input.tsx`, `components/ui/avatar.tsx`, `components/ui/toast.tsx`
- Test: `components/ui/primitives.test.tsx`, `components/ui/toast.test.tsx`

**Interfaces:**
- Consumes: Tailwind tokens (Task 1).
- Produces: `Button` (`variant?: "primary" | "secondary" | "danger"`), `Card`, `Badge` (`variant?: "primary" | "neutral" | "error"`), `Input`, `Avatar` (`{ name, imageUrl?, size? }`), `ToastProvider` + `useToast()` — every Phase 1 screen (Tasks 11-21) imports from these six files.

- [ ] **Step 1: Install `clsx`**

```bash
npm install clsx
```

- [ ] **Step 2: Write `components/ui/button.tsx`**

```tsx
import { ButtonHTMLAttributes, forwardRef } from "react";
import { clsx } from "clsx";

type ButtonVariant = "primary" | "secondary" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:bg-on-primary-fixed-variant",
  secondary: "bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container",
  danger: "text-error hover:bg-error-container",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", className, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      className={clsx(
        "px-4 py-2 rounded-lg font-title-lg text-title-lg transition-colors shadow-sm",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
});
```

- [ ] **Step 3: Write `components/ui/card.tsx`, `components/ui/input.tsx`, `components/ui/badge.tsx`, `components/ui/avatar.tsx`**

```tsx
// components/ui/card.tsx
import { HTMLAttributes } from "react";
import { clsx } from "clsx";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={clsx("bg-surface-container-lowest rounded-xl shadow-sm border border-surface-variant", className)}
      {...props}
    />
  );
}
```

```tsx
// components/ui/input.tsx
import { InputHTMLAttributes, forwardRef } from "react";
import { clsx } from "clsx";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={clsx(
        "w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-shadow",
        className
      )}
      {...props}
    />
  );
});
```

```tsx
// components/ui/badge.tsx
import { HTMLAttributes } from "react";
import { clsx } from "clsx";

type BadgeVariant = "primary" | "neutral" | "error";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  primary: "bg-primary/10 text-primary",
  neutral: "bg-surface-container-high text-on-surface-variant",
  error: "bg-error-container text-on-error-container",
};

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
```

```tsx
// components/ui/avatar.tsx
interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: number;
}

export function Avatar({ name, imageUrl, size = 40 }: AvatarProps) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={name} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }

  return (
    <div
      className="rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label-md font-semibold"
      style={{ width: size, height: size }}
    >
      {initials}
    </div>
  );
}
```

- [ ] **Step 4: Write the failing test for the primitives with conditional logic**

```tsx
// components/ui/primitives.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./button";
import { Badge } from "./badge";
import { Avatar } from "./avatar";

describe("Button", () => {
  it("applies the primary variant by default", () => {
    render(<Button>Gem</Button>);
    expect(screen.getByText("Gem")).toHaveClass("bg-primary");
  });

  it("applies the danger variant when specified", () => {
    render(<Button variant="danger">Slet</Button>);
    expect(screen.getByText("Slet")).toHaveClass("text-error");
  });
});

describe("Badge", () => {
  it("applies the error variant styling", () => {
    render(<Badge variant="error">Forsinket</Badge>);
    expect(screen.getByText("Forsinket")).toHaveClass("bg-error-container");
  });
});

describe("Avatar", () => {
  it("renders initials when no image is provided", () => {
    render(<Avatar name="Mads Jensen" />);
    expect(screen.getByText("MJ")).toBeInTheDocument();
  });

  it("renders an image when imageUrl is provided", () => {
    render(<Avatar name="Mads Jensen" imageUrl="https://example.com/mads.jpg" />);
    expect(screen.getByAltText("Mads Jensen")).toHaveAttribute("src", "https://example.com/mads.jpg");
  });
});
```

- [ ] **Step 5: Run the test — it already passes since components were written in Step 3**

Run: `npm run test`
Expected: PASS. (Components and tests were authored together here since these are simple, low-risk primitives; the important behaviors — variant class switching and initials-vs-image branching — are what's under test.)

- [ ] **Step 6: Write `components/ui/toast.tsx` and its test**

```tsx
// components/ui/toast.tsx
"use client";

import { createContext, useCallback, useContext, useState, ReactNode } from "react";

type ToastVariant = "success" | "error";
type Toast = { id: number; message: string; variant: ToastVariant };

const ToastContext = createContext<{ showToast: (message: string, variant?: ToastVariant) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, variant: ToastVariant = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={
              toast.variant === "success"
                ? "bg-primary text-on-primary px-6 py-3 rounded-lg shadow-lg font-title-lg text-title-lg"
                : "bg-error text-on-error px-6 py-3 rounded-lg shadow-lg font-title-lg text-title-lg"
            }
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
```

```tsx
// components/ui/toast.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ToastProvider, useToast } from "./toast";

function TestButton() {
  const { showToast } = useToast();
  return <button onClick={() => showToast("Ændringer gemt")}>Trigger</button>;
}

describe("Toast", () => {
  it("shows a toast message when showToast is called", () => {
    render(
      <ToastProvider>
        <TestButton />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText("Trigger"));
    expect(screen.getByText("Ændringer gemt")).toBeInTheDocument();
  });
});
```

- [ ] **Step 7: Run tests to verify everything passes**

Run: `npm run test`
Expected: PASS (all primitive + toast tests).

- [ ] **Step 8: Commit**

```bash
git add components/ui package.json package-lock.json
git commit -m "Add Button, Card, Badge, Input, Avatar, and Toast UI primitives"
```

## Task 11: Owner app shell (Sidebar, TopAppBar, layout guard, Phase 2 stub pages)

**Files:**
- Create: `components/sidebar.tsx`, `components/sidebar.test.tsx`, `components/top-app-bar.tsx`, `app/(owner)/layout.tsx`, `app/(owner)/medarbejdere/page.tsx`, `app/(owner)/timer/page.tsx`
- Modify: `app/layout.tsx`, `app/globals.css`

**Interfaces:**
- Consumes: `auth` (Task 3), `ToastProvider` (Task 10).
- Produces: every owner page (Tasks 12-21) renders inside `app/(owner)/layout.tsx`'s `{children}` slot, so it never has to repeat the auth guard, sidebar, or top bar.

- [ ] **Step 1: Add the Material Symbols font and its base style**

Modify `app/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Normann & Hansen",
  description: "Workforce and project management for Normann & Hansen",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="da" className={inter.variable}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

Modify `app/globals.css` (append):

```css
.material-symbols-outlined {
  font-variation-settings: "FILL" 0, "wght" 400, "GRAD" 0, "opsz" 24;
}
```

- [ ] **Step 2: Write the failing test for the Sidebar's active-link logic**

```tsx
// components/sidebar.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sidebar } from "./sidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/projekter",
}));

describe("Sidebar", () => {
  it("marks the current section as active", () => {
    render(<Sidebar />);
    const projectsLink = screen.getByText("Projekter").closest("a");
    expect(projectsLink).toHaveClass("text-primary");
  });

  it("renders all five owner sections", () => {
    render(<Sidebar />);
    for (const label of ["Dashboard", "Kalender", "Projekter", "Medarbejdere", "Timer"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `components/sidebar.tsx` does not exist yet.

- [ ] **Step 4: Write `components/sidebar.tsx`**

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/kalender", label: "Kalender", icon: "calendar_month" },
  { href: "/projekter", label: "Projekter", icon: "construction" },
  { href: "/medarbejdere", label: "Medarbejdere", icon: "group" },
  { href: "/timer", label: "Timer", icon: "timer" },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <nav className="fixed left-0 top-0 h-full w-64 bg-surface-container-low shadow-sm flex flex-col py-base z-20">
      <div className="px-container-padding py-base flex items-center space-x-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-on-primary font-bold text-xl">
          N
        </div>
        <div>
          <h1 className="font-title-lg text-title-lg font-bold text-on-surface">Normann &amp; Hansen</h1>
          <p className="font-label-md text-label-md text-on-surface-variant">Carpentry Management</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={
                    isActive
                      ? "flex items-center px-container-padding py-3 text-primary font-bold border-r-4 border-primary bg-surface-container"
                      : "flex items-center px-container-padding py-3 text-on-surface-variant hover:bg-surface-container-high transition-colors duration-200"
                  }
                >
                  <span className="material-symbols-outlined mr-3">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `components/top-app-bar.tsx`**

```tsx
export function TopAppBar({ userName }: { userName: string }) {
  return (
    <header className="fixed top-0 right-0 h-16 bg-surface border-b border-outline-variant flex justify-between items-center px-gutter w-[calc(100%-16rem)] ml-64 z-10">
      <h2 className="font-title-lg text-title-lg font-bold text-primary">Normann &amp; Hansen</h2>
      <span className="font-body-md text-body-md text-on-surface-variant">{userName}</span>
    </header>
  );
}
```

- [ ] **Step 7: Write `app/(owner)/layout.tsx`**

```tsx
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Sidebar } from "@/components/sidebar";
import { TopAppBar } from "@/components/top-app-bar";
import { ToastProvider } from "@/components/ui/toast";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "owner") {
    redirect("/login");
  }

  return (
    <ToastProvider>
      <div className="min-h-screen bg-background">
        <Sidebar />
        <TopAppBar userName={session.user.name ?? ""} />
        <main className="ml-64 pt-24 px-container-padding pb-section-gap max-w-[1440px]">{children}</main>
      </div>
    </ToastProvider>
  );
}
```

- [ ] **Step 8: Write the Phase 2 stub pages**

```tsx
// app/(owner)/medarbejdere/page.tsx
export default function MedarbejderePage() {
  return (
    <div className="text-center py-section-gap">
      <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Kommer snart</h2>
      <p className="font-body-lg text-body-lg text-on-surface-variant">Medarbejderoversigt er under udvikling.</p>
    </div>
  );
}
```

```tsx
// app/(owner)/timer/page.tsx
export default function TimerPage() {
  return (
    <div className="text-center py-section-gap">
      <h2 className="font-headline-md text-headline-md text-on-surface mb-2">Kommer snart</h2>
      <p className="font-body-lg text-body-lg text-on-surface-variant">Samlet timeoversigt er under udvikling.</p>
    </div>
  );
}
```

- [ ] **Step 9: Manually verify the shell renders**

Run: `npm run dev`, log in as `martin@normann-hansen.dk` / `owner123` (seeded in Task 4). Expected: redirected to `/dashboard` (currently 404 until Task 12 — that's expected), but visiting `/medarbejdere` or `/timer` directly shows the sidebar, top bar, and "Kommer snart" placeholder.

- [ ] **Step 10: Commit**

```bash
git add app/layout.tsx app/globals.css components/sidebar.tsx components/sidebar.test.tsx components/top-app-bar.tsx "app/(owner)"
git commit -m "Add owner app shell: sidebar, top bar, auth-guarded layout, Phase 2 stubs"
```

## Task 12: Owner Dashboard

**Files:**
- Modify: `lib/data/time-entries.ts`, `lib/data/time-entries.test.ts`
- Create: `components/dashboard/summary-cards.tsx`, `components/dashboard/summary-cards.test.tsx`, `components/dashboard/team-status-list.tsx`, `components/dashboard/team-status-list.test.tsx`, `components/dashboard/today-projects.tsx`, `components/dashboard/needs-attention.tsx`, `app/(owner)/dashboard/page.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `listProjects` (Task 5), `getTodayTeamStatus`/`TeamMemberStatus` (Task 7), `getWeekSchedule` (Task 6), `Card`/`Avatar` (Task 10), plus two new functions added here.
- Produces: the working `/dashboard` route; `getTodayTotalMinutes(session)` and `getMissingRegistrations(session)` added to `lib/data/time-entries.ts` (usable by any later task needing daily-hours or missing-registration data).

This task defines "missing registrations" concretely: a carpenter who had a schedule entry **yesterday** but no time entry recorded that day. That is what the summary card counts and what "Needs attention" lists by name — a one-day lookback, not an unbounded history scan.

- [ ] **Step 1: Write the failing tests for the two new data functions**

Modify `lib/data/time-entries.test.ts` — change the import line that reads `import { deriveStatus, getTodayTeamStatus, getProjectHours } from "./time-entries";` to:

```ts
import { deriveStatus, getTodayTeamStatus, getProjectHours, getTodayTotalMinutes, getMissingRegistrations } from "./time-entries";
```

Then append:

```ts
describe("getTodayTotalMinutes", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    await db.delete(timeEntries);
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("sums minutes across today's entries, treating an open entry as ongoing", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const startedAt = new Date();
    startedAt.setHours(startedAt.getHours() - 2);
    await db.insert(timeEntries).values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt });

    const total = await getTodayTotalMinutes(ownerSession(owner.id));
    expect(total).toBeGreaterThanOrEqual(119);
  });
});

describe("getMissingRegistrations", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];
  const cleanupSchedule: { session: AppSession; id: number }[] = [];

  afterEach(async () => {
    for (const { session, id } of cleanupSchedule.splice(0)) await deleteScheduleEntry(session, id);
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("flags a carpenter scheduled yesterday with no time entry that day", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const session = ownerSession(owner.id);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    const entry = await createScheduleEntry(session, {
      projectId: project.id,
      userId: carpenter.id,
      date: yesterdayStr,
      startTime: "07:00",
      endTime: "15:00",
    });
    cleanupSchedule.push({ session, id: entry.id });

    const missing = await getMissingRegistrations(session);
    expect(missing.some((m) => m.userId === carpenter.id)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run test`
Expected: FAIL — `getTodayTotalMinutes` and `getMissingRegistrations` are not exported yet.

- [ ] **Step 3: Add the two functions to `lib/data/time-entries.ts`**

Append (the file already imports `and`, `eq`, `gte`, `lte`, `db`, `timeEntries`, `users`, `scheduleEntries` from Task 7 — add `scheduleEntries` to that import if it isn't already there):

```ts
function yesterdayDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function getTodayTotalMinutes(session: AppSession): Promise<number> {
  requireOwner(session);
  const today = startOfToday();
  const todayStart = new Date(today + "T00:00:00");
  const todayEnd = new Date(today + "T23:59:59");

  const entries = await db
    .select()
    .from(timeEntries)
    .where(and(eq(timeEntries.type, "work"), gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));

  const now = new Date();
  return entries.reduce((sum, e) => sum + ((e.endedAt ?? now).getTime() - e.startedAt.getTime()) / 60000, 0);
}

export async function getMissingRegistrations(session: AppSession) {
  requireOwner(session);
  const yesterday = yesterdayDate();

  const scheduled = await db
    .select({ userId: scheduleEntries.userId, userName: users.name })
    .from(scheduleEntries)
    .innerJoin(users, eq(scheduleEntries.userId, users.id))
    .where(eq(scheduleEntries.date, yesterday));

  const uniqueScheduled = [...new Map(scheduled.map((s) => [s.userId, s])).values()];
  if (uniqueScheduled.length === 0) return [];

  const yStart = new Date(yesterday + "T00:00:00");
  const yEnd = new Date(yesterday + "T23:59:59");
  const entries = await db
    .select({ userId: timeEntries.userId })
    .from(timeEntries)
    .where(and(gte(timeEntries.startedAt, yStart), lte(timeEntries.startedAt, yEnd)));
  const registeredUserIds = new Set(entries.map((e) => e.userId));

  return uniqueScheduled.filter((s) => !registeredUserIds.has(s.userId));
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Write the failing tests for the two dashboard components with real logic**

```tsx
// components/dashboard/summary-cards.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SummaryCards } from "./summary-cards";

describe("SummaryCards", () => {
  it("formats total minutes as Danish-style decimal hours and shows the shift ratio", () => {
    render(
      <SummaryCards
        onShiftCount={5}
        totalCarpenters={6}
        activeProjectsCount={3}
        totalMinutesToday={90}
        missingRegistrationsCount={1}
      />
    );
    expect(screen.getByText("1,5 t")).toBeInTheDocument();
    expect(screen.getByText("5 / 6")).toBeInTheDocument();
  });
});
```

```tsx
// components/dashboard/team-status-list.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TeamStatusList } from "./team-status-list";

describe("TeamStatusList", () => {
  it("renders the Danish status label for each member", () => {
    render(
      <TeamStatusList
        members={[
          { user: { id: 1, name: "Mads Jensen", avatarUrl: null }, status: "working", currentProjectName: "Nyt tag", startTime: "07:02" },
          { user: { id: 2, name: "Anders Larsen", avatarUrl: null }, status: "not_started", currentProjectName: null, startTime: null },
        ]}
      />
    );
    expect(screen.getByText(/Arbejder/)).toBeInTheDocument();
    expect(screen.getByText(/Ikke startet/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 6: Run the tests to verify they fail**

Run: `npm run test`
Expected: FAIL — the two components don't exist yet.

- [ ] **Step 7: Write `components/dashboard/summary-cards.tsx`**

```tsx
import { Card } from "@/components/ui/card";

function formatHours(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} t`;
}

interface SummaryCardsProps {
  onShiftCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  totalMinutesToday: number;
  missingRegistrationsCount: number;
}

export function SummaryCards({
  onShiftCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  const items = [
    { label: "Medarbejdere på arbejde", value: `${onShiftCount} / ${totalCarpenters}` },
    { label: "Aktive projekter", value: String(activeProjectsCount) },
    { label: "Timer i dag", value: formatHours(totalMinutesToday) },
    { label: "Manglende registreringer", value: String(missingRegistrationsCount) },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      {items.map((item) => (
        <Card key={item.label} className="p-6">
          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">{item.label}</p>
          <p className="font-display text-display text-on-surface">{item.value}</p>
        </Card>
      ))}
    </div>
  );
}
```

- [ ] **Step 8: Write `components/dashboard/team-status-list.tsx`**

```tsx
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamMemberStatus } from "@/lib/data/time-entries";

const STATUS_LABELS: Record<TeamMemberStatus, string> = {
  working: "Arbejder",
  on_break: "Pause",
  not_started: "Ikke startet",
  finished: "Færdig",
  absent: "Fraværende",
};

const STATUS_DOT_CLASSES: Record<TeamMemberStatus, string> = {
  working: "bg-primary",
  on_break: "bg-primary/50",
  not_started: "bg-outline-variant",
  finished: "bg-outline",
  absent: "bg-error",
};

interface TeamStatusListProps {
  members: {
    user: { id: number; name: string; avatarUrl: string | null };
    status: TeamMemberStatus;
    currentProjectName: string | null;
    startTime: string | null;
  }[];
}

export function TeamStatusList({ members }: TeamStatusListProps) {
  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Dagens hold</h3>
      <Card className="divide-y divide-surface-variant">
        {members.map((member) => (
          <div key={member.user.id} className="flex items-center gap-4 p-4">
            <Avatar name={member.user.name} imageUrl={member.user.avatarUrl} />
            <div className="flex-1">
              <p className="font-body-md text-body-md text-on-surface font-medium">{member.user.name}</p>
              <p className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${STATUS_DOT_CLASSES[member.status]}`} />
                {STATUS_LABELS[member.status]}
                {member.currentProjectName ? ` · ${member.currentProjectName}` : ""}
              </p>
            </div>
            {member.startTime && (
              <span className="font-label-md text-label-md text-on-surface-variant">{member.startTime} → Nu</span>
            )}
          </div>
        ))}
      </Card>
    </section>
  );
}
```

- [ ] **Step 9: Run the tests to verify they pass**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 10: Write `components/dashboard/today-projects.tsx` and `components/dashboard/needs-attention.tsx`** (no dedicated test — purely presentational, no branching logic beyond an empty-state check that's exercised manually in Step 12)

```tsx
// components/dashboard/today-projects.tsx
import { Card } from "@/components/ui/card";

interface TodayProjectsProps {
  projects: { id: number; name: string; address: string; employees: string[]; startTime: string; endTime: string }[];
}

export function TodayProjects({ projects }: TodayProjectsProps) {
  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Dagens projekter</h3>
      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen projekter planlagt i dag.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
          {projects.map((project) => (
            <Card key={project.id} className="p-6">
              <h4 className="font-headline-md text-headline-md text-on-surface">{project.name}</h4>
              <p className="font-body-md text-body-md text-on-surface-variant mb-3">{project.address}</p>
              <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">
                {project.employees.length} medarbejdere
              </p>
              <p className="font-body-md text-body-md text-on-surface mb-2">{project.employees.join(", ")}</p>
              <p className="font-label-md text-label-md text-on-surface-variant">
                {project.startTime} – {project.endTime}
              </p>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
```

```tsx
// components/dashboard/needs-attention.tsx
import { Card } from "@/components/ui/card";

export function NeedsAttention({ items }: { items: string[] }) {
  if (items.length === 0) return null;

  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Kræver opmærksomhed</h3>
      <Card className="divide-y divide-surface-variant">
        {items.map((item, i) => (
          <p key={i} className="p-4 font-body-md text-body-md text-on-surface">
            {item}
          </p>
        ))}
      </Card>
    </section>
  );
}
```

- [ ] **Step 11: Write `app/(owner)/dashboard/page.tsx`, wiring every function above together**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { getTodayTeamStatus, getTodayTotalMinutes, getMissingRegistrations } from "@/lib/data/time-entries";
import { getWeekSchedule } from "@/lib/data/schedule";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { TeamStatusList } from "@/components/dashboard/team-status-list";
import { TodayProjects } from "@/components/dashboard/today-projects";
import { NeedsAttention } from "@/components/dashboard/needs-attention";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function tomorrowISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export default async function DashboardPage() {
  const session = await requireOwnerSession();
  const today = todayISO();

  const [teamStatus, allProjects, totalMinutesToday, missingRegistrations, weekSchedule] = await Promise.all([
    getTodayTeamStatus(session),
    listProjects(session),
    getTodayTotalMinutes(session),
    getMissingRegistrations(session),
    getWeekSchedule(session, today),
  ]);

  const activeProjectsCount = allProjects.filter((p) => p.status === "active").length;
  const onShiftCount = teamStatus.filter((t) => t.status === "working" || t.status === "on_break").length;

  const todayEntries = weekSchedule.filter((e) => e.date === today);
  const projectsById = new Map(allProjects.map((p) => [p.id, p]));
  const todayProjectsMap = new Map<
    number,
    { id: number; name: string; address: string; employees: string[]; startTime: string; endTime: string }
  >();
  for (const entry of todayEntries) {
    const existing = todayProjectsMap.get(entry.projectId);
    if (existing) {
      existing.employees.push(entry.userName);
    } else {
      todayProjectsMap.set(entry.projectId, {
        id: entry.projectId,
        name: entry.projectName,
        address: projectsById.get(entry.projectId)?.address ?? "",
        employees: [entry.userName],
        startTime: entry.startTime,
        endTime: entry.endTime,
      });
    }
  }

  const tomorrow = tomorrowISO();
  const startingTomorrow = allProjects.filter((p) => p.startDate === tomorrow);

  const attentionItems = [
    ...missingRegistrations.map((m) => `${m.userName} mangler at registrere timer fra i går.`),
    ...startingTomorrow.map((p) => `Projekt ${p.name} starter i morgen.`),
  ];

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Godmorgen, {session.user.name}</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">Her er overblikket over din arbejdsdag.</p>
      </div>
      <SummaryCards
        onShiftCount={onShiftCount}
        totalCarpenters={teamStatus.length}
        activeProjectsCount={activeProjectsCount}
        totalMinutesToday={totalMinutesToday}
        missingRegistrationsCount={missingRegistrations.length}
      />
      <TeamStatusList members={teamStatus} />
      <TodayProjects projects={[...todayProjectsMap.values()]} />
      <NeedsAttention items={attentionItems} />
    </div>
  );
}
```

- [ ] **Step 12: Manually verify the dashboard against seed data**

Run: `npm run dev`, log in as `martin@normann-hansen.dk` / `owner123`. Expected: lands on `/dashboard` showing "Godmorgen, Martin", four summary cards, Mads/Peter as "Arbejder" and Jonas as "Pause" in Dagens hold (per the Task 4 seed data), and Strandvej 42 / Køgevej 18 cards in Dagens projekter.

- [ ] **Step 13: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts components/dashboard "app/(owner)/dashboard"
git commit -m "Add Owner Dashboard with team status, today's projects, and needs-attention"
```

## Task 13: Owner Projects list (search, filters, create)

**Files:**
- Create: `app/(owner)/projekter/validation.ts`, `app/(owner)/projekter/validation.test.ts`, `app/(owner)/projekter/actions.ts`, `app/(owner)/projekter/page.tsx`, `components/projects/project-card.tsx`, `components/projects/new-project-dialog.tsx`, `components/projects/projects-list-client.tsx`, `components/projects/projects-list-client.test.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession`, `listProjects`, `createProject` (Task 5), `Card`/`Badge`/`Button`/`Input`/`useToast` (Task 10).
- Produces: the working `/projekter` route; `ProjectCard` (reused by Task 14's project detail header link-back and nowhere else in Phase 1).

- [ ] **Step 1: Install `zod`**

```bash
npm install zod
```

- [ ] **Step 2: Write the failing test for form validation**

```ts
// app/(owner)/projekter/validation.test.ts
import { describe, it, expect } from "vitest";
import { parseCreateProjectInput } from "./validation";

function formDataFrom(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

describe("parseCreateProjectInput", () => {
  it("accepts valid input", () => {
    const result = parseCreateProjectInput(formDataFrom({ name: "Nyt tag", address: "Strandvej 42" }));
    expect(result.success).toBe(true);
  });

  it("rejects a missing name", () => {
    const result = parseCreateProjectInput(formDataFrom({ address: "Strandvej 42" }));
    expect(result.success).toBe(false);
  });

  it("rejects a missing address", () => {
    const result = parseCreateProjectInput(formDataFrom({ name: "Nyt tag" }));
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `validation.ts` does not exist yet.

- [ ] **Step 4: Write `app/(owner)/projekter/validation.ts`**

Kept separate from `actions.ts` deliberately: a `"use server"` file may only export async functions, and this parser is synchronous so it can be unit-tested directly without a session or database.

```ts
import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(1, "Navn er påkrævet"),
  address: z.string().min(1, "Adresse er påkrævet"),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export function parseCreateProjectInput(formData: FormData) {
  return createProjectSchema.safeParse({
    name: formData.get("name"),
    address: formData.get("address"),
    description: formData.get("description") || undefined,
    startDate: formData.get("startDate") || undefined,
    endDate: formData.get("endDate") || undefined,
  });
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `app/(owner)/projekter/actions.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProject } from "@/lib/data/projects";
import { parseCreateProjectInput } from "./validation";

export type CreateProjectResult = { error?: string };

export async function createProjectAction(formData: FormData): Promise<CreateProjectResult> {
  const parsed = parseCreateProjectInput(formData);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Ugyldige data" };
  }

  const session = await requireOwnerSession();
  await createProject(session, parsed.data);
  revalidatePath("/projekter");
  return {};
}
```

- [ ] **Step 7: Write `components/projects/project-card.tsx`**

```tsx
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

const STATUS_VARIANT: Record<string, "primary" | "neutral"> = {
  planned: "neutral",
  active: "primary",
  completed: "neutral",
};

interface ProjectCardProps {
  project: { id: number; name: string; address: string; status: string; startDate: string | null; endDate: string | null };
}

export function ProjectCard({ project }: ProjectCardProps) {
  return (
    <Link href={`/projekter/${project.id}`}>
      <Card className="p-6 hover:shadow-md transition-shadow">
        <div className="flex justify-between items-start mb-3">
          <h3 className="font-title-lg text-title-lg text-on-surface">{project.name}</h3>
          <Badge variant={STATUS_VARIANT[project.status]}>{STATUS_LABELS[project.status]}</Badge>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant">{project.address}</p>
        {project.startDate && (
          <p className="font-label-md text-label-md text-on-surface-variant mt-3">
            Start: {project.startDate}
            {project.endDate ? ` · Slut: ${project.endDate}` : ""}
          </p>
        )}
      </Card>
    </Link>
  );
}
```

- [ ] **Step 8: Write `components/projects/new-project-dialog.tsx`**

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { createProjectAction } from "@/app/(owner)/projekter/actions";

export function NewProjectDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  return (
    <>
      <Button onClick={() => setOpen(true)}>Nyt projekt</Button>
      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4">
            <h3 className="font-headline-md text-headline-md text-on-surface">Nyt projekt</h3>
            <form
              className="space-y-4"
              action={async (formData) => {
                const result = await createProjectAction(formData);
                if (result.error) {
                  setError(result.error);
                } else {
                  setError(null);
                  setOpen(false);
                  showToast("Projekt oprettet");
                }
              }}
            >
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Navn</label>
                <Input name="name" required />
              </div>
              <div>
                <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Adresse</label>
                <Input name="address" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
                  <Input name="startDate" type="date" />
                </div>
                <div>
                  <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
                  <Input name="endDate" type="date" />
                </div>
              </div>
              {error && <p className="font-body-md text-body-md text-error">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Annuller
                </Button>
                <Button type="submit">Opret</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 9: Write the failing test for the search/filter logic**

```tsx
// components/projects/projects-list-client.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ProjectsListClient } from "./projects-list-client";

const projects = [
  { id: 1, name: "Nyt tag", address: "Strandvej 42", status: "active", startDate: "2026-08-24", endDate: "2026-09-04" },
  { id: 2, name: "Ny terrasse", address: "Køgevej 18", status: "active", startDate: "2026-08-20", endDate: "2026-08-29" },
  { id: 3, name: "Service", address: "Industrivej 7", status: "planned", startDate: "2026-09-01", endDate: null },
];

describe("ProjectsListClient", () => {
  it("filters by status", () => {
    render(<ProjectsListClient projects={projects} />);
    fireEvent.click(screen.getByText("Kommende"));
    expect(screen.getByText("Service")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
  });

  it("filters by search text across name and address", () => {
    render(<ProjectsListClient projects={projects} />);
    fireEvent.change(screen.getByPlaceholderText("Søg projekter..."), { target: { value: "Køgevej" } });
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 10: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `ProjectsListClient` does not exist yet.

- [ ] **Step 11: Write `components/projects/projects-list-client.tsx`**

```tsx
"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { ProjectCard } from "./project-card";
import { NewProjectDialog } from "./new-project-dialog";

type Filter = "all" | "active" | "planned" | "completed";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Alle" },
  { key: "active", label: "Aktive" },
  { key: "planned", label: "Kommende" },
  { key: "completed", label: "Afsluttede" },
];

interface Project {
  id: number;
  name: string;
  address: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
}

export function ProjectsListClient({ projects }: { projects: Project[] }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const matchesFilter = filter === "all" || p.status === filter;
      const matchesSearch =
        search.trim() === "" ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.address.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [projects, search, filter]);

  return (
    <div className="space-y-section-gap">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Projekter</h2>
        <NewProjectDialog />
      </div>
      <div className="flex flex-col md:flex-row gap-4 md:items-center">
        <Input
          placeholder="Søg projekter..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="md:w-64"
        />
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={
                filter === f.key
                  ? "px-4 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md"
                  : "px-4 py-2 rounded-lg border border-outline-variant text-on-surface-variant font-label-md text-label-md"
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen projekter fundet.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-gutter">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 12: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 13: Write `app/(owner)/projekter/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { ProjectsListClient } from "@/components/projects/projects-list-client";

export default async function ProjectsPage() {
  const session = await requireOwnerSession();
  const projects = await listProjects(session);
  return <ProjectsListClient projects={projects} />;
}
```

- [ ] **Step 14: Manually verify against seed data**

Run: `npm run dev`, navigate to `/projekter`. Expected: three project cards (Nyt tag, Ny terrasse, Service); search and the four filter chips narrow the grid; "Nyt projekt" opens the dialog, and submitting a valid project shows a toast and the new card appears (after the page revalidates).

- [ ] **Step 15: Commit**

```bash
git add "app/(owner)/projekter" components/projects package.json package-lock.json
git commit -m "Add Owner Projects list with search, filters, and project creation"
```

## Task 14: Project detail shell (tabs) and Overblik tab

**Files:**
- Modify: `lib/data/projects.ts`, `lib/data/projects.test.ts`
- Create: `components/projects/project-tabs.tsx`, `components/projects/project-tabs.test.tsx`, `app/(owner)/projekter/[id]/layout.tsx`, `app/(owner)/projekter/[id]/page.tsx`, `app/(owner)/projekter/[id]/overblik/page.tsx`

**Interfaces:**
- Consumes: `getProjectDetail` (Task 5), `listTasks` (Task 8), `getTodayTeamStatus` (Task 7), `Badge` (Task 10).
- Produces: `getProjectAssignees(session, projectId)` added to `lib/data/projects.ts` — used here and reusable by any later task needing a project's team roster; the `app/(owner)/projekter/[id]/layout.tsx` shell that Tasks 15-19 render inside.

Scope note: Overblik covers description, dates, assigned employees, today's on-site team, and task-completion progress, matching the spec. "Recent activity" from the spec is cut for Phase 1 — it would need a unified activity log spanning tasks/notes/photos, which doesn't exist yet and isn't core to the "what's happening on this job" question the tab answers.

- [ ] **Step 1: Write the failing test for `getProjectAssignees`**

Modify `lib/data/projects.test.ts` — add `projectAssignments` to the `@/db/schema` import (there is no existing schema import in this file yet; add `import { projectAssignments } from "@/db/schema";` and `import { db } from "@/db";`), change the function import line to:

```ts
import { listProjects, createProject, getProjectAssignees } from "./projects";
```

Then append:

```ts
describe("getProjectAssignees", () => {
  it("returns assigned users for an authorized session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });

    const assignees = await getProjectAssignees(sessionFor(owner), project.id);
    expect(assignees.some((a) => a.id === carpenter.id)).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `getProjectAssignees` is not exported yet.

- [ ] **Step 3: Add `getProjectAssignees` to `lib/data/projects.ts`**

Add `users` to the existing `@/db/schema` import (`import { projects, projectAssignments, users } from "@/db/schema";`), then append:

```ts
export async function getProjectAssignees(session: AppSession, projectId: number) {
  await getProjectDetail(session, projectId);
  return db
    .select({ id: users.id, name: users.name })
    .from(projectAssignments)
    .innerJoin(users, eq(projectAssignments.userId, users.id))
    .where(eq(projectAssignments.projectId, projectId));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Write the failing test for tab active-state**

```tsx
// components/projects/project-tabs.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProjectTabs } from "./project-tabs";

vi.mock("next/navigation", () => ({
  usePathname: () => "/projekter/1/opgaver",
}));

describe("ProjectTabs", () => {
  it("marks the current tab as active", () => {
    render(<ProjectTabs projectId={1} />);
    expect(screen.getByText("Opgaver")).toHaveClass("text-primary");
    expect(screen.getByText("Overblik")).not.toHaveClass("text-primary");
  });
});
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `ProjectTabs` does not exist yet.

- [ ] **Step 7: Write `components/projects/project-tabs.tsx`**

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { slug: "overblik", label: "Overblik" },
  { slug: "opgaver", label: "Opgaver" },
  { slug: "timer", label: "Timer" },
  { slug: "billeder", label: "Billeder" },
  { slug: "dokumenter", label: "Dokumenter" },
  { slug: "noter", label: "Noter" },
];

export function ProjectTabs({ projectId }: { projectId: number }) {
  const pathname = usePathname();

  return (
    <div className="border-b border-surface-variant flex gap-6">
      {TABS.map((tab) => {
        const href = `/projekter/${projectId}/${tab.slug}`;
        const isActive = pathname === href;
        return (
          <Link
            key={tab.slug}
            href={href}
            className={
              isActive
                ? "font-title-lg text-title-lg text-primary pb-3 -mb-px border-b-2 border-primary"
                : "font-title-lg text-title-lg text-on-surface-variant hover:text-primary pb-3 -mb-px border-b-2 border-transparent"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 8: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 9: Write `app/(owner)/projekter/[id]/layout.tsx`**

```tsx
import { notFound } from "next/navigation";
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectDetail } from "@/lib/data/projects";
import { Badge } from "@/components/ui/badge";
import { ProjectTabs } from "@/components/projects/project-tabs";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

export default async function ProjectDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const projectId = Number(id);
  if (Number.isNaN(projectId)) notFound();

  const session = await requireOwnerSession();
  let project;
  try {
    project = await getProjectDetail(session, projectId);
  } catch {
    notFound();
  }

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">{project.name}</h2>
        <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">{project.address}</p>
        <Badge variant={project.status === "active" ? "primary" : "neutral"} className="mt-2">
          {STATUS_LABELS[project.status]}
        </Badge>
      </div>
      <ProjectTabs projectId={projectId} />
      {children}
    </div>
  );
}
```

- [ ] **Step 10: Write `app/(owner)/projekter/[id]/page.tsx`**

```tsx
import { redirect } from "next/navigation";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/projekter/${id}/overblik`);
}
```

- [ ] **Step 11: Write `app/(owner)/projekter/[id]/overblik/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectDetail, getProjectAssignees } from "@/lib/data/projects";
import { listTasks } from "@/lib/data/tasks";
import { getTodayTeamStatus } from "@/lib/data/time-entries";

export default async function ProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();

  const [project, assignees, tasks, teamStatus] = await Promise.all([
    getProjectDetail(session, projectId),
    getProjectAssignees(session, projectId),
    listTasks(session, projectId),
    getTodayTeamStatus(session),
  ]);

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);
  const todayTeam = teamStatus.filter((t) => t.currentProjectName === project.name);

  return (
    <div className="space-y-section-gap">
      {project.description && <p className="font-body-md text-body-md text-on-surface">{project.description}</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
        <div>
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Periode</h4>
          <p className="font-body-md text-body-md text-on-surface">
            {project.startDate ?? "–"} til {project.endDate ?? "–"}
          </p>
        </div>
        <div>
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Tilknyttede medarbejdere</h4>
          <p className="font-body-md text-body-md text-on-surface">
            {assignees.length > 0 ? assignees.map((a) => a.name).join(", ") : "Ingen tilknyttet"}
          </p>
        </div>
      </div>

      <div>
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Fremgang</h4>
        <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden max-w-md">
          <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <p className="font-label-md text-label-md text-on-surface-variant mt-1">
          {completedCount} af {tasks.length} opgaver udført ({progress}%)
        </p>
      </div>

      {todayTeam.length > 0 && (
        <div>
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Dagens team</h4>
          <p className="font-body-md text-body-md text-on-surface">{todayTeam.map((t) => t.user.name).join(", ")}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 12: Manually verify**

Run: `npm run dev`, click into "Nyt tag" from `/projekter`. Expected: redirected to `/projekter/{id}/overblik`, header shows the project name/address/status badge, six tabs render with Overblik active, and the overview shows the seeded task progress (1 of 5 completed, 20%) and Mads/Jonas as assigned employees.

- [ ] **Step 13: Commit**

```bash
git add lib/data/projects.ts lib/data/projects.test.ts components/projects/project-tabs.tsx components/projects/project-tabs.test.tsx "app/(owner)/projekter/[id]"
git commit -m "Add project detail shell with tab navigation and Overblik tab"
```

## Task 15: Project detail — Opgaver tab

**Files:**
- Create: `app/(owner)/projekter/[id]/opgaver/actions.ts`, `app/(owner)/projekter/[id]/opgaver/page.tsx`, `components/projects/task-list.tsx`, `components/projects/task-list.test.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `createTask`/`updateTaskStatus`/`reorderTasks` (Task 8), `Input`/`Button` (Task 10).
- Produces: the working `/projekter/[id]/opgaver` route.

Reordering uses simple up/down buttons rather than drag-and-drop — the calendar (Task 21) is where drag-and-drop earns its keep (moving a shift between people/days); a short task list doesn't need a second drag implementation for the same value.

- [ ] **Step 1: Write the failing test**

```tsx
// components/projects/task-list.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TaskList } from "./task-list";

vi.mock("@/app/(owner)/projekter/[id]/opgaver/actions", () => ({
  addTaskAction: vi.fn().mockResolvedValue({ id: 99, title: "Ny opgave", status: "not_started", position: 2 }),
  cycleTaskStatusAction: vi.fn().mockResolvedValue(undefined),
  moveTaskAction: vi.fn().mockResolvedValue(undefined),
}));

const tasks = [
  { id: 1, title: "Demonter tag", status: "not_started" as const, position: 0 },
  { id: 2, title: "Monter undertag", status: "not_started" as const, position: 1 },
];

describe("TaskList", () => {
  it("cycles a task's status icon forward when clicked", () => {
    render(<TaskList projectId={1} initialTasks={tasks} />);
    const toggle = screen.getByLabelText("Skift status for Demonter tag");
    expect(toggle.querySelector(".material-symbols-outlined")?.textContent).toBe("radio_button_unchecked");
    fireEvent.click(toggle);
    expect(toggle.querySelector(".material-symbols-outlined")?.textContent).toBe("pending");
  });

  it("disables moving the first task up and the last task down", () => {
    render(<TaskList projectId={1} initialTasks={tasks} />);
    expect(screen.getByLabelText("Flyt Demonter tag op")).toBeDisabled();
    expect(screen.getByLabelText("Flyt Monter undertag ned")).toBeDisabled();
    expect(screen.getByLabelText("Flyt Demonter tag ned")).not.toBeDisabled();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `TaskList` and the actions module don't exist yet.

- [ ] **Step 3: Write `app/(owner)/projekter/[id]/opgaver/actions.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createTask, updateTaskStatus, reorderTasks } from "@/lib/data/tasks";

export async function addTaskAction(projectId: number, title: string) {
  const session = await requireOwnerSession();
  const task = await createTask(session, projectId, title);
  revalidatePath(`/projekter/${projectId}/opgaver`);
  return task;
}

export async function cycleTaskStatusAction(
  projectId: number,
  taskId: number,
  status: "not_started" | "in_progress" | "completed"
) {
  const session = await requireOwnerSession();
  await updateTaskStatus(session, taskId, status);
  revalidatePath(`/projekter/${projectId}/opgaver`);
  revalidatePath(`/projekter/${projectId}/overblik`);
}

export async function moveTaskAction(projectId: number, orderedIds: number[]) {
  const session = await requireOwnerSession();
  await reorderTasks(session, projectId, orderedIds);
  revalidatePath(`/projekter/${projectId}/opgaver`);
}
```

- [ ] **Step 4: Write `components/projects/task-list.tsx`**

```tsx
"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addTaskAction, cycleTaskStatusAction, moveTaskAction } from "@/app/(owner)/projekter/[id]/opgaver/actions";

type TaskStatus = "not_started" | "in_progress" | "completed";

interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  position: number;
}

const STATUS_ICON: Record<TaskStatus, string> = {
  completed: "check_circle",
  in_progress: "pending",
  not_started: "radio_button_unchecked",
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: "in_progress",
  in_progress: "completed",
  completed: "not_started",
};

export function TaskList({ projectId, initialTasks }: { projectId: number; initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [newTitle, setNewTitle] = useState("");
  const [, startTransition] = useTransition();

  function handleToggle(task: Task) {
    const nextStatus = NEXT_STATUS[task.status];
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    startTransition(async () => {
      await cycleTaskStatusAction(projectId, task.id, nextStatus);
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= tasks.length) return;
    const reordered = [...tasks];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setTasks(reordered);
    startTransition(async () => {
      await moveTaskAction(projectId, reordered.map((t) => t.id));
    });
  }

  function handleAdd() {
    if (!newTitle.trim()) return;
    const title = newTitle.trim();
    setNewTitle("");
    startTransition(async () => {
      const task = await addTaskAction(projectId, title);
      setTasks((prev) => [...prev, task]);
    });
  }

  return (
    <div className="space-y-2">
      {tasks.map((task, index) => (
        <div
          key={task.id}
          className="flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-surface-variant"
        >
          <button onClick={() => handleToggle(task)} className="text-primary" aria-label={`Skift status for ${task.title}`}>
            <span className="material-symbols-outlined">{STATUS_ICON[task.status]}</span>
          </button>
          <span
            className={
              task.status === "completed"
                ? "font-body-md text-body-md text-on-surface-variant line-through flex-1"
                : "font-body-md text-body-md text-on-surface flex-1"
            }
          >
            {task.title}
          </span>
          <div className="flex gap-1">
            <button
              onClick={() => handleMove(index, -1)}
              disabled={index === 0}
              aria-label={`Flyt ${task.title} op`}
              className="text-on-surface-variant disabled:opacity-30"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
            </button>
            <button
              onClick={() => handleMove(index, 1)}
              disabled={index === tasks.length - 1}
              aria-label={`Flyt ${task.title} ned`}
              className="text-on-surface-variant disabled:opacity-30"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
            </button>
          </div>
        </div>
      ))}
      <div className="flex gap-2 pt-2">
        <Input
          placeholder="Ny opgave..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button type="button" onClick={handleAdd}>
          Tilføj
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `app/(owner)/projekter/[id]/opgaver/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listTasks } from "@/lib/data/tasks";
import { TaskList } from "@/components/projects/task-list";

export default async function ProjectTasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const tasks = await listTasks(session, projectId);

  return <TaskList projectId={projectId} initialTasks={tasks} />;
}
```

- [ ] **Step 7: Manually verify against seed data**

Run: `npm run dev`, open the Opgaver tab on "Nyt tag". Expected: the five seeded tasks render in order, "Demonter eksisterende tag" shows the completed (checked) icon, clicking any icon cycles its state, up/down arrows reorder, and adding a new task appends it.

- [ ] **Step 8: Commit**

```bash
git add "app/(owner)/projekter/[id]/opgaver" components/projects/task-list.tsx components/projects/task-list.test.tsx
git commit -m "Add project Opgaver tab with status cycling and reordering"
```

## Task 16: Project detail — Timer tab, and the shared week-math helper

**Files:**
- Create: `lib/calendar-week.ts`, `lib/calendar-week.test.ts`, `app/(owner)/projekter/[id]/timer/page.tsx`

**Interfaces:**
- Consumes: `getProjectHours` (Task 7).
- Produces: `getMondayOf(date: Date): string`, `addWeeks(weekStart: string, weeks: number): string`, `formatWeekLabel(weekStart: string): string` from `lib/calendar-week.ts` — Task 20/21 (the owner Calendar) reuse all three for week navigation, so this logic is written once here rather than duplicated.

- [ ] **Step 1: Write the failing test for the date math**

```ts
// lib/calendar-week.test.ts
import { describe, it, expect } from "vitest";
import { getMondayOf, addWeeks } from "./calendar-week";

describe("getMondayOf", () => {
  it("returns the same date when given a Monday", () => {
    expect(getMondayOf(new Date("2026-09-07T12:00:00Z"))).toBe("2026-09-07");
  });

  it("returns the preceding Monday when given a Thursday", () => {
    expect(getMondayOf(new Date("2026-09-10T12:00:00Z"))).toBe("2026-09-07");
  });

  it("returns the preceding Monday when given a Sunday", () => {
    expect(getMondayOf(new Date("2026-09-13T12:00:00Z"))).toBe("2026-09-07");
  });
});

describe("addWeeks", () => {
  it("adds a week", () => {
    expect(addWeeks("2026-09-07", 1)).toBe("2026-09-14");
  });

  it("subtracts a week", () => {
    expect(addWeeks("2026-09-07", -1)).toBe("2026-08-31");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/calendar-week.ts` does not exist yet.

- [ ] **Step 3: Write `lib/calendar-week.ts`**

```ts
export function getMondayOf(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function addWeeks(weekStart: string, weeks: number): string {
  const d = new Date(weekStart + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

export function formatWeekLabel(weekStart: string): string {
  const start = new Date(weekStart + "T00:00:00Z");
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const monthFmt = new Intl.DateTimeFormat("da-DK", { month: "long", timeZone: "UTC" });
  return `${start.getUTCDate()}.–${end.getUTCDate()}. ${monthFmt.format(end)}`;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Write `app/(owner)/projekter/[id]/timer/page.tsx`**

```tsx
import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectHours } from "@/lib/data/time-entries";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";

function formatMinutes(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} timer`;
}

export default async function ProjectHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { id } = await params;
  const { week } = await searchParams;
  const projectId = Number(id);
  const session = await requireOwnerSession();

  const weekStart = week ?? getMondayOf(new Date());
  const { entries, totalMinutes } = await getProjectHours(session, projectId, weekStart);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
        {entries.length === 0 ? (
          <p className="p-4 font-body-md text-body-md text-on-surface-variant">Ingen registrerede timer denne uge.</p>
        ) : (
          entries.map((entry) => (
            <div key={entry.userId} className="flex justify-between p-4">
              <span className="font-body-md text-body-md text-on-surface">{entry.userName}</span>
              <span className="font-body-md text-body-md text-on-surface-variant">{formatMinutes(entry.totalMinutes)}</span>
            </div>
          ))
        )}
        <div className="flex justify-between p-4 font-title-lg text-title-lg text-on-surface">
          <span>Total</span>
          <span>{formatMinutes(totalMinutes)}</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Manually verify**

Run: `npm run dev`, open the Timer tab on "Nyt tag". Expected: current week's registered hours per employee (empty for the current real week unless seed dates fall in it — the seed data uses `new Date()` for its time entries, so hours should show for today), a total row, and Forrige/Næste navigating between weeks via the `?week=` query param.

- [ ] **Step 7: Commit**

```bash
git add lib/calendar-week.ts lib/calendar-week.test.ts "app/(owner)/projekter/[id]/timer"
git commit -m "Add project Timer tab and shared week-math helper"
```

## Task 17: Project detail — Billeder tab

**Files:**
- Create: `app/(owner)/projekter/[id]/billeder/actions.ts`, `app/(owner)/projekter/[id]/billeder/page.tsx`, `components/projects/photo-gallery.tsx`, `components/projects/photo-gallery.test.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `listProjectPhotos`/`createProjectPhoto` (Task 9), `Button`/`Input` (Task 10).
- Produces: the working `/projekter/[id]/billeder` route with upload, grid, and large preview.

- [ ] **Step 1: Install `@vercel/blob`**

```bash
npm install @vercel/blob
```

- [ ] **Step 2: Write the failing test**

```tsx
// components/projects/photo-gallery.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PhotoGallery } from "./photo-gallery";

vi.mock("@/app/(owner)/projekter/[id]/billeder/actions", () => ({
  uploadPhotoAction: vi.fn().mockResolvedValue(undefined),
}));

const photos = [{ id: 1, blobUrl: "https://blob.test/a.jpg", note: "Gavl" }];

describe("PhotoGallery", () => {
  it("shows the empty state when there are no photos", () => {
    render(<PhotoGallery projectId={1} photos={[]} />);
    expect(screen.getByText("Ingen billeder endnu.")).toBeInTheDocument();
  });

  it("opens a large preview with the note when a thumbnail is clicked", () => {
    render(<PhotoGallery projectId={1} photos={photos} />);
    fireEvent.click(screen.getByAltText("Gavl"));
    expect(screen.getAllByAltText("Gavl")).toHaveLength(2);
    expect(screen.getByText("Gavl")).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `PhotoGallery` and the actions module don't exist yet.

- [ ] **Step 4: Write `app/(owner)/projekter/[id]/billeder/actions.ts`**

```ts
"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectPhoto } from "@/lib/data/photos";

export async function uploadPhotoAction(projectId: number, formData: FormData) {
  const session = await requireOwnerSession();
  const file = formData.get("file") as File | null;
  const note = formData.get("note") as string | null;

  if (!file || file.size === 0) {
    throw new Error("Vælg et billede");
  }

  const blob = await put(`projects/${projectId}/photos/${Date.now()}-${file.name}`, file, { access: "public" });

  await createProjectPhoto(session, projectId, { blobUrl: blob.url, note: note || undefined });
  revalidatePath(`/projekter/${projectId}/billeder`);
}
```

- [ ] **Step 5: Write `components/projects/photo-gallery.tsx`**

```tsx
"use client";

import { useState } from "react";
import { uploadPhotoAction } from "@/app/(owner)/projekter/[id]/billeder/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface Photo {
  id: number;
  blobUrl: string;
  note: string | null;
}

export function PhotoGallery({ projectId, photos }: { projectId: number; photos: Photo[] }) {
  const [preview, setPreview] = useState<Photo | null>(null);
  const { showToast } = useToast();

  return (
    <div className="space-y-gutter">
      <form
        className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
        action={async (formData) => {
          await uploadPhotoAction(projectId, formData);
          showToast("Billede uploadet");
        }}
      >
        <input type="file" name="file" accept="image/*" required className="font-body-md text-body-md" />
        <Input name="note" placeholder="Note (valgfri)" className="flex-1 min-w-[160px]" />
        <Button type="submit">Upload</Button>
      </form>

      {photos.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen billeder endnu.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter">
          {photos.map((photo) => (
            <button
              key={photo.id}
              onClick={() => setPreview(photo)}
              className="aspect-square overflow-hidden rounded-lg border border-surface-variant"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.blobUrl} alt={photo.note ?? "Projektbillede"} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50" onClick={() => setPreview(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.blobUrl} alt={preview.note ?? "Projektbillede"} className="max-w-3xl max-h-[80vh] rounded-lg" />
          {preview.note && <p className="absolute bottom-8 text-white font-body-md text-body-md">{preview.note}</p>}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 7: Write `app/(owner)/projekter/[id]/billeder/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listProjectPhotos } from "@/lib/data/photos";
import { PhotoGallery } from "@/components/projects/photo-gallery";

export default async function ProjectPhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const photos = await listProjectPhotos(session, projectId);

  return <PhotoGallery projectId={projectId} photos={photos} />;
}
```

- [ ] **Step 8: Manually verify**

Requires a `BLOB_READ_WRITE_TOKEN` in `.env.local` — get one from the Vercel dashboard (Storage → your Blob store → `.env.local` tab) and add it before testing this step, since `@vercel/blob`'s `put()` call fails without it.

Run: `npm run dev`, open the Billeder tab on any project, upload an image with a note. Expected: a toast confirms the upload, the thumbnail appears in the grid, and clicking it opens the large preview with the note overlaid.

- [ ] **Step 9: Commit**

```bash
git add "app/(owner)/projekter/[id]/billeder" components/projects/photo-gallery.tsx components/projects/photo-gallery.test.tsx package.json package-lock.json
git commit -m "Add project Billeder tab with Vercel Blob upload and large preview"
```

## Task 18: Project detail — Dokumenter tab

**Files:**
- Create: `app/(owner)/projekter/[id]/dokumenter/actions.ts`, `app/(owner)/projekter/[id]/dokumenter/page.tsx`, `components/projects/document-list.tsx`, `components/projects/document-list.test.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `listProjectDocuments`/`createProjectDocument` (Task 9), `Button` (Task 10), `@vercel/blob` (installed in Task 17).
- Produces: the working `/projekter/[id]/dokumenter` route.

- [ ] **Step 1: Write the failing test**

```tsx
// components/projects/document-list.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DocumentList } from "./document-list";

vi.mock("@/app/(owner)/projekter/[id]/dokumenter/actions", () => ({
  uploadDocumentAction: vi.fn().mockResolvedValue(undefined),
}));

describe("DocumentList", () => {
  it("shows the empty state when there are no documents", () => {
    render(<DocumentList projectId={1} documents={[]} />);
    expect(screen.getByText("Ingen dokumenter endnu.")).toBeInTheDocument();
  });

  it("links each document to its blob URL", () => {
    render(
      <DocumentList
        projectId={1}
        documents={[{ id: 1, blobUrl: "https://blob.test/tegning.pdf", filename: "tegning.pdf" }]}
      />
    );
    expect(screen.getByText("tegning.pdf").closest("a")).toHaveAttribute("href", "https://blob.test/tegning.pdf");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `DocumentList` and the actions module don't exist yet.

- [ ] **Step 3: Write `app/(owner)/projekter/[id]/dokumenter/actions.ts`**

```ts
"use server";

import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectDocument } from "@/lib/data/documents";

export async function uploadDocumentAction(projectId: number, formData: FormData) {
  const session = await requireOwnerSession();
  const file = formData.get("file") as File | null;

  if (!file || file.size === 0) {
    throw new Error("Vælg en fil");
  }

  const blob = await put(`projects/${projectId}/documents/${Date.now()}-${file.name}`, file, { access: "public" });

  await createProjectDocument(session, projectId, { blobUrl: blob.url, filename: file.name });
  revalidatePath(`/projekter/${projectId}/dokumenter`);
}
```

- [ ] **Step 4: Write `components/projects/document-list.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { uploadDocumentAction } from "@/app/(owner)/projekter/[id]/dokumenter/actions";

interface Document {
  id: number;
  blobUrl: string;
  filename: string;
}

export function DocumentList({ projectId, documents }: { projectId: number; documents: Document[] }) {
  const { showToast } = useToast();

  return (
    <div className="space-y-gutter">
      <form
        className="flex flex-wrap gap-2 items-center bg-surface-container-lowest border border-surface-variant rounded-xl p-4"
        action={async (formData) => {
          await uploadDocumentAction(projectId, formData);
          showToast("Dokument uploadet");
        }}
      >
        <input type="file" name="file" required className="font-body-md text-body-md" />
        <Button type="submit">Upload</Button>
      </form>

      {documents.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen dokumenter endnu.</p>
      ) : (
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
          {documents.map((doc) => (
            <a
              key={doc.id}
              href={doc.blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 p-4 hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-on-surface-variant">description</span>
              <span className="font-body-md text-body-md text-on-surface">{doc.filename}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `app/(owner)/projekter/[id]/dokumenter/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listProjectDocuments } from "@/lib/data/documents";
import { DocumentList } from "@/components/projects/document-list";

export default async function ProjectDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const documents = await listProjectDocuments(session, projectId);

  return <DocumentList projectId={projectId} documents={documents} />;
}
```

- [ ] **Step 7: Manually verify**

Run: `npm run dev`, open the Dokumenter tab on any project, upload a PDF. Expected: a toast confirms the upload, the file appears in the list, and clicking it opens the file in a new tab.

- [ ] **Step 8: Commit**

```bash
git add "app/(owner)/projekter/[id]/dokumenter" components/projects/document-list.tsx components/projects/document-list.test.tsx
git commit -m "Add project Dokumenter tab with file upload and list"
```

## Task 19: Project detail — Noter tab

**Files:**
- Create: `app/(owner)/projekter/[id]/noter/actions.ts`, `app/(owner)/projekter/[id]/noter/page.tsx`, `components/projects/note-list.tsx`, `components/projects/note-list.test.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `listProjectNotes`/`createProjectNote` (Task 9), `Input`/`Button` (Task 10).
- Produces: the working `/projekter/[id]/noter` route.

Note: `createdAt` is typed as `Date`, not `string`, throughout this task — Next.js's server-to-client serialization (both for page props and for values returned from a `"use server"` action) preserves `Date` instances natively, so there's no manual ISO-string conversion anywhere in this stack.

- [ ] **Step 1: Write the failing test**

```tsx
// components/projects/note-list.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NoteList } from "./note-list";

vi.mock("@/app/(owner)/projekter/[id]/noter/actions", () => ({
  addNoteAction: vi.fn(),
}));

describe("NoteList", () => {
  it("shows the empty state when there are no notes", () => {
    render(<NoteList projectId={1} initialNotes={[]} />);
    expect(screen.getByText("Ingen noter endnu.")).toBeInTheDocument();
  });

  it("renders each note's author and body", () => {
    render(
      <NoteList
        projectId={1}
        initialNotes={[
          { id: 1, body: "Der mangler 6 stk. 45x195.", userName: "Mads Jensen", createdAt: new Date("2026-09-07T10:42:00Z") },
        ]}
      />
    );
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Der mangler 6 stk. 45x195.")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `NoteList` and the actions module don't exist yet.

- [ ] **Step 3: Write `app/(owner)/projekter/[id]/noter/actions.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createProjectNote } from "@/lib/data/notes";

export async function addNoteAction(projectId: number, body: string) {
  const session = await requireOwnerSession();
  const note = await createProjectNote(session, projectId, body);
  revalidatePath(`/projekter/${projectId}/noter`);
  return { id: note.id, body: note.body, createdAt: note.createdAt, userName: session.user.name ?? "" };
}
```

- [ ] **Step 4: Write `components/projects/note-list.tsx`**

```tsx
"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addNoteAction } from "@/app/(owner)/projekter/[id]/noter/actions";

interface Note {
  id: number;
  body: string;
  userName: string;
  createdAt: Date;
}

function formatTimestamp(date: Date): string {
  return new Date(date).toLocaleString("da-DK", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function NoteList({ projectId, initialNotes }: { projectId: number; initialNotes: Note[] }) {
  const [notes, setNotes] = useState(initialNotes);
  const [body, setBody] = useState("");
  const [, startTransition] = useTransition();

  function handleAdd() {
    if (!body.trim()) return;
    const text = body.trim();
    setBody("");
    startTransition(async () => {
      const note = await addNoteAction(projectId, text);
      setNotes((prev) => [note, ...prev]);
    });
  }

  return (
    <div className="space-y-gutter">
      <div className="flex gap-2">
        <Input
          placeholder="Skriv en note..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button type="button" onClick={handleAdd}>
          Tilføj
        </Button>
      </div>

      {notes.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen noter endnu.</p>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note.id} className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4">
              <div className="flex justify-between mb-1">
                <span className="font-label-md text-label-md text-on-surface font-semibold">{note.userName}</span>
                <span className="font-label-md text-label-md text-on-surface-variant">{formatTimestamp(note.createdAt)}</span>
              </div>
              <p className="font-body-md text-body-md text-on-surface">{note.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `app/(owner)/projekter/[id]/noter/page.tsx`**

```tsx
import { requireOwnerSession } from "@/lib/data/session";
import { listProjectNotes } from "@/lib/data/notes";
import { NoteList } from "@/components/projects/note-list";

export default async function ProjectNotesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const notes = await listProjectNotes(session, projectId);

  return <NoteList projectId={projectId} initialNotes={notes} />;
}
```

- [ ] **Step 7: Manually verify**

Run: `npm run dev`, open the Noter tab on any project, add a note. Expected: it appears immediately at the top of the list with your name and a timestamp.

- [ ] **Step 8: Commit**

```bash
git add "app/(owner)/projekter/[id]/noter" components/projects/note-list.tsx components/projects/note-list.test.tsx
git commit -m "Add project Noter tab"
```

## Task 20: Owner Calendar — read-only weekly grid

**Files:**
- Create: `components/calendar/assignment-block.tsx`, `components/calendar/week-grid.tsx`, `components/calendar/week-grid.test.tsx`, `app/(owner)/kalender/page.tsx`

**Interfaces:**
- Consumes: `requireOwnerSession` (Task 5), `listCarpenters` (Task 5), `getWeekSchedule` (Task 6), `getMondayOf`/`addWeeks`/`formatWeekLabel` (Task 16).
- Produces: `WeekGrid` (`{ carpenters, weekStart, entries }`) — Task 21 wraps this same component with drag-and-drop; the working (read-only so far) `/kalender` route.

- [ ] **Step 1: Write the failing test**

```tsx
// components/calendar/week-grid.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

const carpenters = [
  { id: 1, name: "Mads Jensen" },
  { id: 2, name: "Peter Hansen" },
];

const entries = [
  {
    id: 1,
    projectId: 10,
    projectName: "Nyt tag",
    userId: 1,
    userName: "Mads Jensen",
    date: "2026-09-07",
    startTime: "07:00:00",
    endTime: "15:00:00",
  },
];

describe("WeekGrid", () => {
  it("renders all carpenters as rows", () => {
    render(<WeekGrid carpenters={carpenters} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("places an entry only under the correct carpenter", () => {
    render(<WeekGrid carpenters={carpenters} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("07:00–15:00")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `WeekGrid` does not exist yet.

- [ ] **Step 3: Write `components/calendar/assignment-block.tsx`**

```tsx
interface ScheduleEntry {
  id: number;
  projectName: string;
  startTime: string;
  endTime: string;
}

export function AssignmentBlock({ entry }: { entry: ScheduleEntry }) {
  return (
    <div className="bg-primary/10 border border-primary/20 rounded-lg p-2 mb-1">
      <p className="font-label-md text-label-md text-primary font-semibold">{entry.projectName}</p>
      <p className="font-label-md text-label-md text-on-surface-variant">
        {entry.startTime.slice(0, 5)}–{entry.endTime.slice(0, 5)}
      </p>
    </div>
  );
}
```

- [ ] **Step 4: Write `components/calendar/week-grid.tsx`**

```tsx
import { AssignmentBlock } from "./assignment-block";

interface Carpenter {
  id: number;
  name: string;
}

interface ScheduleEntry {
  id: number;
  projectId: number;
  projectName: string;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
}

const WEEKDAY_LABELS = ["MAN", "TIR", "ONS", "TOR", "FRE"];

function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function WeekGrid({
  carpenters,
  weekStart,
  entries,
}: {
  carpenters: Carpenter[];
  weekStart: string;
  entries: ScheduleEntry[];
}) {
  const dates = weekdayDates(weekStart);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="text-left p-2 font-label-md text-label-md text-on-surface-variant w-40"></th>
            {dates.map((date, i) => (
              <th key={date} className="text-left p-2 font-label-md text-label-md text-on-surface-variant">
                {WEEKDAY_LABELS[i]} <span className="text-on-surface">{date.slice(8, 10)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {carpenters.map((carpenter) => (
            <tr key={carpenter.id} className="border-t border-surface-variant">
              <td className="p-2 font-body-md text-body-md text-on-surface font-medium">{carpenter.name}</td>
              {dates.map((date) => {
                const dayEntries = entries.filter((e) => e.userId === carpenter.id && e.date === date);
                return (
                  <td key={date} className="p-2 align-top">
                    {dayEntries.map((entry) => (
                      <AssignmentBlock key={entry.id} entry={entry} />
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 6: Write `app/(owner)/kalender/page.tsx`**

```tsx
import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { listCarpenters } from "@/lib/data/users";
import { getWeekSchedule } from "@/lib/data/schedule";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { WeekGrid } from "@/components/calendar/week-grid";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [carpenters, entries] = await Promise.all([listCarpenters(session), getWeekSchedule(session, weekStart)]);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Kalender</h2>
        <div className="flex items-center gap-2">
          <Link
            href={`/kalender?week=${getMondayOf(new Date())}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            I dag
          </Link>
          <Link
            href={`/kalender?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <span className="font-title-lg text-title-lg text-on-surface px-2">{formatWeekLabel(weekStart)}</span>
          <Link
            href={`/kalender?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <WeekGrid carpenters={carpenters} weekStart={weekStart} entries={entries} />
    </div>
  );
}
```

- [ ] **Step 7: Manually verify against seed data**

Run: `npm run dev`, open `/kalender`. Expected: six carpenter rows, and if today falls Mon-Fri, Mads/Jonas show a "Nyt tag" block and Peter/Anders show a "Ny terrasse" block on today's column (per the Task 4 seed data); Today/Forrige/Næste navigate weeks.

- [ ] **Step 8: Commit**

```bash
git add components/calendar/assignment-block.tsx components/calendar/week-grid.tsx components/calendar/week-grid.test.tsx "app/(owner)/kalender"
git commit -m "Add read-only weekly planning calendar"
```

## Task 21: Owner Calendar — drag-and-drop reassignment, create/edit/delete

**Files:**
- Create: `lib/calendar-dnd.ts`, `lib/calendar-dnd.test.ts`, `components/calendar/assignment-dialog.tsx`, `app/(owner)/kalender/actions.ts`
- Modify: `components/calendar/week-grid.tsx`, `components/calendar/week-grid.test.tsx`, `app/(owner)/kalender/page.tsx`

**Interfaces:**
- Consumes: `createScheduleEntry`/`moveScheduleEntry`/`deleteScheduleEntry` (Task 6), `listProjects` (Task 5), `listCarpenters` (Task 5), `Button`/`Input` (Task 10), `AssignmentBlock` (Task 20, unchanged — the drag/click handlers wrap it rather than modifying it).
- Produces: `applyMove(entries, entryId, changes)` — the optimistic-update reducer, unit-tested on its own since simulating real HTML5 drag events in jsdom is unreliable; the fully interactive `/kalender` route.

Native HTML5 drag-and-drop (`draggable`, `onDragStart`/`onDragOver`/`onDrop`) is used directly — no drag library. The one piece of real logic (computing the updated entries array) is extracted into `applyMove` so it's tested directly; the component test below exercises click interactions (open edit/create dialogs) rather than simulating drag events, which is the reliable way to test this in jsdom.

- [ ] **Step 1: Write the failing test for the optimistic-update reducer**

```ts
// lib/calendar-dnd.test.ts
import { describe, it, expect } from "vitest";
import { applyMove } from "./calendar-dnd";

describe("applyMove", () => {
  it("updates only the matching entry's fields", () => {
    const entries = [
      { id: 1, userId: 10, date: "2026-09-07" },
      { id: 2, userId: 11, date: "2026-09-07" },
    ];
    const result = applyMove(entries, 1, { userId: 12, date: "2026-09-08" });
    expect(result).toEqual([
      { id: 1, userId: 12, date: "2026-09-08" },
      { id: 2, userId: 11, date: "2026-09-07" },
    ]);
  });

  it("leaves the array unchanged if no entry matches", () => {
    const entries = [{ id: 1, userId: 10, date: "2026-09-07" }];
    const result = applyMove(entries, 99, { userId: 12 });
    expect(result).toEqual(entries);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test`
Expected: FAIL — `lib/calendar-dnd.ts` does not exist yet.

- [ ] **Step 3: Write `lib/calendar-dnd.ts`**

```ts
export interface ScheduleEntryLike {
  id: number;
  userId: number;
  date: string;
}

export function applyMove<T extends ScheduleEntryLike>(
  entries: T[],
  entryId: number,
  changes: { userId?: number; date?: string }
): T[] {
  return entries.map((e) => (e.id === entryId ? { ...e, ...changes } : e));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Write `app/(owner)/kalender/actions.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/data/session";
import { createScheduleEntry, moveScheduleEntry, deleteScheduleEntry } from "@/lib/data/schedule";
import { listProjects } from "@/lib/data/projects";
import { listCarpenters } from "@/lib/data/users";

type ScheduleEntryInput = { projectId: number; userId: number; date: string; startTime: string; endTime: string };
type RequireOwnerSession = Awaited<ReturnType<typeof requireOwnerSession>>;

async function enrich(
  session: RequireOwnerSession,
  entry: { id: number; projectId: number; userId: number; date: string; startTime: string; endTime: string }
) {
  const [projects, carpenters] = await Promise.all([listProjects(session), listCarpenters(session)]);
  const project = projects.find((p) => p.id === entry.projectId);
  const carpenter = carpenters.find((c) => c.id === entry.userId);
  return {
    id: entry.id,
    projectId: entry.projectId,
    projectName: project?.name ?? "",
    userId: entry.userId,
    userName: carpenter?.name ?? "",
    date: entry.date,
    startTime: entry.startTime,
    endTime: entry.endTime,
  };
}

export async function createScheduleEntryAction(data: ScheduleEntryInput) {
  const session = await requireOwnerSession();
  const entry = await createScheduleEntry(session, data);
  revalidatePath("/kalender");
  return enrich(session, entry);
}

export async function moveScheduleEntryAction(entryId: number, changes: Partial<ScheduleEntryInput>) {
  const session = await requireOwnerSession();
  const entry = await moveScheduleEntry(session, entryId, changes);
  revalidatePath("/kalender");
  return enrich(session, entry);
}

export async function deleteScheduleEntryAction(entryId: number) {
  const session = await requireOwnerSession();
  await deleteScheduleEntry(session, entryId);
  revalidatePath("/kalender");
}
```

- [ ] **Step 6: Write `components/calendar/assignment-dialog.tsx`**

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createScheduleEntryAction, moveScheduleEntryAction, deleteScheduleEntryAction } from "@/app/(owner)/kalender/actions";

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
}
interface ScheduleEntry {
  id: number;
  projectId: number;
  projectName: string;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
}

type DialogState = { mode: "edit"; entry: ScheduleEntry } | { mode: "create"; userId: number; date: string };

export function AssignmentDialog({
  state,
  carpenters,
  projects,
  onClose,
  onSaved,
  onDeleted,
}: {
  state: DialogState;
  carpenters: Carpenter[];
  projects: Project[];
  onClose: () => void;
  onSaved: (entry: ScheduleEntry) => void;
  onDeleted: (entryId: number) => void;
}) {
  const isEdit = state.mode === "edit";
  const [projectId, setProjectId] = useState(isEdit ? state.entry.projectId : (projects[0]?.id ?? 0));
  const [userId, setUserId] = useState(isEdit ? state.entry.userId : state.userId);
  const [date, setDate] = useState(isEdit ? state.entry.date : state.date);
  const [startTime, setStartTime] = useState(isEdit ? state.entry.startTime.slice(0, 5) : "07:00");
  const [endTime, setEndTime] = useState(isEdit ? state.entry.endTime.slice(0, 5) : "15:00");
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    try {
      if (isEdit) {
        const updated = await moveScheduleEntryAction(state.entry.id, { projectId, userId, date, startTime, endTime });
        onSaved(updated);
      } else {
        const created = await createScheduleEntryAction({ projectId, userId, date, startTime, endTime });
        onSaved(created);
      }
    } catch {
      setError("Kunne ikke gemme");
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    try {
      await deleteScheduleEntryAction(state.entry.id);
      onDeleted(state.entry.id);
    } catch {
      setError("Kunne ikke slette");
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-container-lowest rounded-xl p-container-padding w-full max-w-md space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-headline-md text-headline-md text-on-surface">{isEdit ? "Rediger vagt" : "Ny vagt"}</h3>
        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Projekt</label>
          <select
            value={projectId}
            onChange={(e) => setProjectId(Number(e.target.value))}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Medarbejder</label>
          <select
            value={userId}
            onChange={(e) => setUserId(Number(e.target.value))}
            className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg px-3 py-2 font-body-md text-body-md"
          >
            {carpenters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Dato</label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Start</label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <label className="block font-label-md text-label-md text-on-surface-variant mb-1">Slut</label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
        </div>
        {error && <p className="font-body-md text-body-md text-error">{error}</p>}
        <div className="flex justify-between pt-2">
          {isEdit ? (
            <Button type="button" variant="danger" onClick={handleDelete}>
              Fjern
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Annuller
            </Button>
            <Button type="button" onClick={handleSave}>
              Gem
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Write the failing tests for the interactive grid**

Replace the full contents of `components/calendar/week-grid.test.tsx`:

```tsx
// components/calendar/week-grid.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

vi.mock("@/app/(owner)/kalender/actions", () => ({
  createScheduleEntryAction: vi.fn(),
  moveScheduleEntryAction: vi.fn(),
  deleteScheduleEntryAction: vi.fn(),
}));

const carpenters = [
  { id: 1, name: "Mads Jensen" },
  { id: 2, name: "Peter Hansen" },
];
const projects = [{ id: 10, name: "Nyt tag" }];
const entries = [
  {
    id: 1,
    projectId: 10,
    projectName: "Nyt tag",
    userId: 1,
    userName: "Mads Jensen",
    date: "2026-09-07",
    startTime: "07:00:00",
    endTime: "15:00:00",
  },
];

describe("WeekGrid", () => {
  it("renders all carpenters as rows", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("places an entry only under the correct carpenter", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("07:00–15:00")).toBeInTheDocument();
  });

  it("opens the edit dialog when an assignment block is clicked", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    fireEvent.click(screen.getByText("Nyt tag"));
    expect(screen.getByText("Rediger vagt")).toBeInTheDocument();
  });

  it("opens the create dialog from the Planlæg arbejde button", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    fireEvent.click(screen.getByText("Planlæg arbejde"));
    expect(screen.getByText("Ny vagt")).toBeInTheDocument();
  });
});
```

- [ ] **Step 8: Run the tests to verify the new ones fail**

Run: `npm run test`
Expected: FAIL — `WeekGrid` doesn't yet accept `projects`, render the "Planlæg arbejde" button, or open dialogs.

- [ ] **Step 9: Replace the full contents of `components/calendar/week-grid.tsx`**

```tsx
"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { AssignmentBlock } from "./assignment-block";
import { AssignmentDialog } from "./assignment-dialog";
import { applyMove } from "@/lib/calendar-dnd";
import { moveScheduleEntryAction } from "@/app/(owner)/kalender/actions";

interface Carpenter {
  id: number;
  name: string;
}
interface Project {
  id: number;
  name: string;
}
interface ScheduleEntry {
  id: number;
  projectId: number;
  projectName: string;
  userId: number;
  userName: string;
  date: string;
  startTime: string;
  endTime: string;
}

type DialogState = { mode: "edit"; entry: ScheduleEntry } | { mode: "create"; userId: number; date: string } | null;

const WEEKDAY_LABELS = ["MAN", "TIR", "ONS", "TOR", "FRE"];

function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function WeekGrid({
  carpenters,
  projects,
  weekStart,
  entries: initialEntries,
}: {
  carpenters: Carpenter[];
  projects: Project[];
  weekStart: string;
  entries: ScheduleEntry[];
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [dialogState, setDialogState] = useState<DialogState>(null);
  const dates = weekdayDates(weekStart);

  function handleDrop(entryId: number, userId: number, date: string) {
    setEntries((prev) => applyMove(prev, entryId, { userId, date }));
    moveScheduleEntryAction(entryId, { userId, date });
  }

  return (
    <>
      <div className="flex justify-end mb-2">
        <Button
          type="button"
          onClick={() => setDialogState({ mode: "create", userId: carpenters[0]?.id ?? 0, date: dates[0] })}
        >
          Planlæg arbejde
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="text-left p-2 font-label-md text-label-md text-on-surface-variant w-40"></th>
              {dates.map((date, i) => (
                <th key={date} className="text-left p-2 font-label-md text-label-md text-on-surface-variant">
                  {WEEKDAY_LABELS[i]} <span className="text-on-surface">{date.slice(8, 10)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {carpenters.map((carpenter) => (
              <tr key={carpenter.id} className="border-t border-surface-variant">
                <td className="p-2 font-body-md text-body-md text-on-surface font-medium">{carpenter.name}</td>
                {dates.map((date) => {
                  const dayEntries = entries.filter((e) => e.userId === carpenter.id && e.date === date);
                  return (
                    <td
                      key={date}
                      className="p-2 align-top min-h-[64px] hover:bg-surface-container-low transition-colors"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const entryId = Number(e.dataTransfer.getData("text/plain"));
                        if (entryId) handleDrop(entryId, carpenter.id, date);
                      }}
                      onClick={(e) => {
                        if (e.target === e.currentTarget) {
                          setDialogState({ mode: "create", userId: carpenter.id, date });
                        }
                      }}
                    >
                      {dayEntries.map((entry) => (
                        <div
                          key={entry.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(entry.id))}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDialogState({ mode: "edit", entry });
                          }}
                        >
                          <AssignmentBlock entry={entry} />
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {dialogState && (
        <AssignmentDialog
          state={dialogState}
          carpenters={carpenters}
          projects={projects}
          onClose={() => setDialogState(null)}
          onSaved={(updated) => {
            setEntries((prev) => (prev.some((e) => e.id === updated.id) ? prev.map((e) => (e.id === updated.id ? updated : e)) : [...prev, updated]));
            setDialogState(null);
          }}
          onDeleted={(entryId) => {
            setEntries((prev) => prev.filter((e) => e.id !== entryId));
            setDialogState(null);
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 10: Run the tests to verify they pass**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 11: Modify `app/(owner)/kalender/page.tsx` to fetch and pass `projects`**

Change the import line to add `listProjects`:

```tsx
import { listProjects } from "@/lib/data/projects";
```

Change the `Promise.all` and the `WeekGrid` usage:

```tsx
const [carpenters, entries, projects] = await Promise.all([
  listCarpenters(session),
  getWeekSchedule(session, weekStart),
  listProjects(session),
]);
```

```tsx
<WeekGrid carpenters={carpenters} projects={projects} weekStart={weekStart} entries={entries} />
```

- [ ] **Step 12: Manually verify the full interactive calendar**

Run: `npm run dev`, open `/kalender`. Expected: dragging a "Nyt tag" block from Mads's row to Peter's row moves it (and persists after a page refresh); clicking a block opens "Rediger vagt" with Fjern/Annuller/Gem; clicking empty grid space or "Planlæg arbejde" opens "Ny vagt" and creating one adds a new block.

- [ ] **Step 13: Commit**

```bash
git add lib/calendar-dnd.ts lib/calendar-dnd.test.ts components/calendar/assignment-dialog.tsx components/calendar/week-grid.tsx components/calendar/week-grid.test.tsx "app/(owner)/kalender"
git commit -m "Add drag-and-drop reassignment and create/edit/delete to the planning calendar"
```

---

## Self-Review Notes

- **Spec coverage**: every Phase 1 item in the design spec has a task — auth/data model (Tasks 1-9), Dashboard (Task 12), Calendar (Tasks 20-21), Projects list (Task 13), Project detail's six tabs (Tasks 14-19). The two Phase-1-adjacent scope cuts (Overblik's "recent activity", and "missing registrations" defined as a one-day lookback rather than unbounded history) are stated explicitly in their tasks, not silently dropped.
- **Type consistency**: `ScheduleEntry`'s shape (`id, projectId, projectName, userId, userName, date, startTime, endTime`) is identical across `lib/data/schedule.ts`, `week-grid.tsx`, `assignment-block.tsx`, `assignment-dialog.tsx`, and the `kalender/actions.ts` `enrich()` helper. `AppSession` is defined once (Task 5) and imported everywhere else. `TeamMemberStatus` is defined once (Task 7) and imported by the Dashboard components (Task 12).
- **Placeholder scan**: no task contains TBD/TODO markers or "implement error handling" style steps; every step shows the actual code or command.
