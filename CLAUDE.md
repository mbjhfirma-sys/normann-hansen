# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Internal tool for the Danish carpentry firm **Normann & Hansen**: workforce and
project management. Next.js 15 (App Router) + React 19 + TypeScript + Tailwind,
Drizzle ORM against Neon Postgres, Auth.js v5, Vitest.

All user-facing copy is **Danish** — page titles, labels, toasts, metadata. Code,
comments and identifiers stay English.

## Commands

```bash
npm run dev                # dev server (default port 3000)
npm run build              # production build
npm run test               # full suite: dotenv -e .env.local -- vitest run
npm run test:watch         # watch mode
npm run db:seed            # (re)seed the dev database from db/seed.ts
npm run reset              # alias for db:seed
npm run dev:fresh          # db:seed + rm -rf .next + dev
npm run db:generate        # drizzle-kit generate (create a migration from schema.ts)
npm run db:migrate         # drizzle-kit migrate (apply migrations)
npm run lint               # next lint
npx tsc --noEmit           # type check (no dedicated script)
```

Tests hit the real Neon dev database — there is no separate test database and no
mocking layer. Every `afterEach` cleans up only the rows its own test created
(scoped by user/project id); avoid reintroducing a blanket `db.delete(timeEntries)`
or similar — one used to sit in several `lib/data/time-entries.test.ts` blocks and
caused the full suite to flake by deleting rows a concurrently-running test file
was still asserting on.

## Environment

`.env.local` (git-ignored) supplies:

- `DATABASE_URL` — Neon Postgres connection string. Required.
- `AUTH_SECRET` — Auth.js v5 session/JWT secret. Required.
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob token, read implicitly by `@vercel/blob`.
  Only needed for file uploads on the Kvalitetssikring (photos) and Dokumenter tabs.
  **Not currently configured in this environment** — those uploads fail until it is set
  (the UI now surfaces a Danish error toast rather than falsely reporting success).
- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` — Pusher Channels
  app credentials, read by `lib/realtime.ts`'s `notifyChange()` to push a "changed"
  event to every open tab after a mutation. `NEXT_PUBLIC_PUSHER_KEY` /
  `NEXT_PUBLIC_PUSHER_CLUSTER` are the client-safe copies `components/live-updates.tsx`
  subscribes with. If any of the six is missing, both sides degrade silently to
  no live updates rather than throwing — see the missing-env-var guards in those
  two files. Must be set on the production host too, not just `.env.local`.

## Architecture

### Session-first data layer

The central rule: **every exported function in `lib/data/*.ts` takes the caller's
session as its first argument and enforces authorization itself.** No page, layout,
or server action queries Drizzle directly — they call a `lib/data` function.

Two authorization shapes:

- **Owner-only** — a local `requireOwner(session)` throwing `"Not authorized"`
  (`schedule.ts`, most of `time-entries.ts`, mutations in `tasks.ts`).
- **Owner-or-assigned-carpenter** — delegate to `getProjectDetail(session, projectId)`
  in `lib/data/projects.ts`, which checks `project_assignments` for non-owners and
  throws if there is no assignment. `photos.ts`, `documents.ts`, `notes.ts` and
  `tasks.ts` all route their project-scoped reads *and* mutations through it, so a
  mutation can never touch a project the caller cannot see.

A third shape covers self-scoped carpenter functions (`getMyStatus`, `clockIn`/
`startBreak`/`endBreak`/`clockOut`, `getMyWeekHours`, `getMyWeekSchedule`,
`listMyProjects`): no `userId` parameter at all — every one derives its scope
from `session.user.id`, so there is no call site that could pass an arbitrary
user's id. `clockIn` additionally checks `project_assignments` before opening
a work entry, since the project id *is* caller-supplied there.

### Routing and auth

- Auth.js v5 (`auth.ts`) with a **Credentials** provider, JWT session strategy,
  bcrypt password hashes in `users.password_hash`. The `jwt`/`session` callbacks
  carry `id` and `role` onto the session.
- `lib/data/session.ts` exposes `requireSession()` and `requireOwnerSession()` —
  this is how pages and server actions obtain the `AppSession` they pass into
  `lib/data` functions.
- `app/(owner)/*` and `app/(carpenter)/*` are gated **twice** each
  (defense-in-depth): `middleware.ts` redirects a non-owner off the owner
  prefixes (`/dashboard`, `/kalender`, `/projekter`, `/medarbejdere`, `/timer`,
  `/indstillinger`) to `/hjem`, and a non-carpenter off the carpenter prefixes
  (`/hjem`, `/mit-kalender`, `/mine-projekter`, `/mine-timer`) to `/dashboard`;
  each route group's own `layout.tsx` re-checks the session server-side and
  redirects to `/login`. Route groups don't create separate URL namespaces, so
  the carpenter routes use their own paths throughout rather than reusing
  `/kalender`, `/projekter`, `/timer`.
- After login, `app/page.tsx` resolves the actual landing route by role
  (`owner` → `/dashboard`, `carpenter` → `/hjem`) — `app/login/actions.ts`
  redirects to `/` and lets it decide, rather than hardcoding a destination.
- Unauthenticated requests are redirected to `/login` by the middleware.

### Data flow

Server Components read via `lib/data`; mutations are server actions in
`app/(owner)/**/actions.ts` that call the same `lib/data` functions and
`revalidatePath`. Client components hold only local UI state — note that
`components/calendar/week-grid.tsx` seeds `useState` from its `entries` prop, so
`app/(owner)/kalender/page.tsx` passes `key={weekStart}` to force a remount when the
week changes.

## Timezone convention

The business is Danish and reasons in **Copenhagen local time**, not UTC and not
server-local time. All date/time computation relative to "now" — what day is today,
what time is it — goes through `lib/time.ts`:

- `copenhagenDateString(date)` → `"YYYY-MM-DD"` for that instant in Copenhagen
- `copenhagenMinutesSinceMidnight(date)` → minutes since Copenhagen midnight
- `formatCopenhagenTime(date)` → `"HH:MM"` in Copenhagen

Do not reintroduce `new Date().toISOString().slice(0, 10)` or
`.toISOString().slice(11, 16)` for user-facing days/times — that is UTC, and has
already produced three separate bugs in this repo (wrong "today", a calendar week
off by one near midnight, and a clock-in time an hour or two early).

Timestamps are stored as Postgres `timestamp` **without** time zone
(`db/schema.ts`); `schedule_entries` uses `date` + `time` columns and pure
`"YYYY-MM-DD"` / `"HH:MM"` strings. Helpers that operate on already-resolved date
strings (`addWeeks`, `formatWeekLabel` in `lib/calendar-week.ts`) do UTC math on
purpose — there is no ambiguity once the day is resolved.

**Known limitation (accepted, not fixed):** the day-boundary range queries in
`lib/data/time-entries.ts` build bounds as `new Date(today + "T00:00:00")` — server-local,
not DST-precise. Near midnight these can be off by up to the DST offset. The *day*
they compute is now correct (via `lib/time.ts`); only the query bounds are approximate.

## Dev-only quick login

`app/login/page.tsx` has a `process.env.NODE_ENV === "development"` gated panel with
one-click login buttons for all 7 seeded accounts (1 owner, 6 carpenters). It is
tree-shaken out of production builds — verified.

Seeded credentials live in `db/seed.ts`: `owner123` (martin@normann-hansen.dk) and
`carpenter123` (the six carpenters). These are **placeholder dev credentials** —
rotate them before any deployment with real users.

## Phase status

**Phase 1 — owner-only core, built:** Dashboard, Kalender (weekly schedule grid
with drag-to-move), Projekter list + create, and Project Detail's seven tabs
(Overblik, Opgaver, Materialer, Timer, Kvalitetssikring, Dokumenter, Noter) —
"Kvalitetssikring" is where photo upload/gallery lives, not a separate
"Billeder" tab.

**Phase 2 — built:** Medarbejdere (employee list + create dialog, per-employee
detail with Oversigt/Kalender/Timer/Projekter tabs), company-wide Timer overview
(`/timer`, weekly MAN–FRE + total table with click-to-drill-down into a day's
entries — edit existing work entries or add new ones), and Indstillinger
(company profile form + password change).

**Phase 3 — built:** the carpenter mobile experience under
`app/(carpenter)/...`, its own bottom-tab-nav route group: Hjem (today's work
and time logging, via the retrospective daily-entry model — `saveMyDayEntries`
in `lib/data/time-entries.ts`, superseding an earlier live clock-in concept),
Mit Kalender (read-only own-schedule list), Mine Projekter (assigned-projects grid
+ six-tab detail — Overblik/Opgaver/Materialer/Kvalitetssikring/Dokumenter/Noter,
reusing `PhotoGallery`/`NoteList`/`DocumentList` via injected server-action props
rather than duplicating them), and Mine Timer (own weekly hours, read-only).
`/kommer-snart` is gone — carpenters now have a real landing page.

**Phase 4 — built:** the Project→Etape→Blok tree (`projects.parentProjectId`,
depth capped at two hops), extra-work cases (`extra_work_cases`), and the
bonus/time-target engine (`lib/time-balance.ts`, `components/projects/time-target-card.tsx`
— target/used/potential-bonus/over-target, rendered on both owner and carpenter
project views) with multi-level hours rollups (`getProjectTimeTargetSplit`,
`getProjectPhaseSummaries`, `getBlokHoursSummaries`, `getProjectHours` in
`lib/data/projects.ts` / `lib/data/time-entries.ts`).

**Phase 5 — built:** connecting hours, assignments, calendar and photos more
tightly:
- A unified, filterable hours drill-down (`getProjectHoursTree`,
  `getProjectHoursDetail` in `lib/data/projects.ts`, rendered by
  `components/projects/hours-tree-view.tsx` on the project Timer tab) plus a
  cross-project historical comparison page (`/projekter/sammenlign`).
- Employee assignment management: `createProject` now defaults to assigning
  every active (non-archived) carpenter to a new top-level project, or
  inherits the parent's current team for a new Etape/Blok;
  `project_assignments.removed_at` soft-removes an assignment (preserving
  history access, blocking new time-logging) without ever being silently
  resurrected by scheduling; `users.archived_at` excludes a departed carpenter
  from those defaults. Managed from a `TeamManagementPanel` on each project's
  Overblik tab; Kalender's shift dialog warns if scheduling a removed carpenter.
- Kalender's week grid can toggle on a registered-time overlay next to the
  planned schedule (`getWeekActualTimeEntries`, `lib/calendar-actual-diff.ts`),
  plus a missing-registrations banner in the sidebar.
- `project_photos` gained optional `task_id`/`extra_work_case_id` tagging (at
  most one set, enforced by a DB CHECK constraint) with filtering in
  `PhotoGallery`.

**Not built yet:** nothing scoped — Phase 5 was the last phase in the current
plan. Future work (offline support, push notifications, etc.) would need its
own spec.

Scope and design for Phases 1–3 live in
`docs/superpowers/specs/2026-08-31-normann-hansen-phase1-design.md` and
`docs/superpowers/plans/2026-08-31-normann-hansen-phase1.md`. The carpenter
time-registration model (Phase 4's retrospective daily-entry design,
superseding an earlier live clock-in concept) is documented in
`docs/superpowers/specs/2026-09-22-carpenter-time-registration-redesign-design.md`.
