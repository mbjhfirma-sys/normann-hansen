# Normann & Hansen — Workforce & Project Management

## Overview

A simple workforce and project management web app for a small Danish carpentry
company: 1 owner and 6 carpenters. Two distinct experiences — a desktop-first
owner console and a mobile-first carpenter app — sharing one data model and one
permission model. Explicit non-goal: this is not an ERP system; every screen
must answer one clear question in seconds, not accumulate features.

Source: the user's Master Prompt (full product spec) and pasted AIDA-generated
mockups establishing the visual language, both provided in conversation.

## Full product vision (all phases)

**Owner** — 5 sections: Dashboard, Kalender (calendar/planning), Projekter,
Medarbejdere (employees), Timer (hours). Plus Indstillinger (settings) and
profile in the sidebar footer.

**Carpenter** — 4 sections, mobile-first: Hjem (home), Kalender, Projekter,
Timer (my hours).

**Permission rules** (enforced at the application level, not just hidden in
the UI):
- Owner: sees/manages all employees, all projects, all schedules, all time
  registrations (view/edit/approve), creates/assigns/edits everything.
- Carpenter: sees only their own schedule, their own assigned projects, their
  own hours; can start/stop their own timer, complete assigned tasks, upload
  photos, add notes, view relevant documents. Cannot see other employees,
  other employees' hours, or any management/company-wide view.

## Phasing

- **Phase 1 (this spec)** — auth/roles, full data model, Owner Dashboard,
  Owner Calendar/Planning, Owner Projects (list + full detail with all six
  tabs).
- **Phase 2 (future spec)** — Owner Medarbejdere (employees) section, Owner
  company-wide Timer (hours) section, and a minimal Owner Indstillinger
  (settings) screen: company profile (name, CVR, address, logo) and password
  change only. Notification preferences and language switching from the
  mockups are dropped — irrelevant for a single-language, 7-person company.
- **Phase 3 (future spec)** — the entire Carpenter/Employee mobile
  experience (Hjem, Kalender, Projekter, Timer).
- **Out of scope entirely** — Hjælp (help/support). It appears as a nav
  link in the mockups but has no specified functionality behind it; not
  worth building a placeholder for.

## Tech stack

- **Framework**: Next.js (App Router) + TypeScript
- **Styling**: Tailwind CSS
- **Database**: Neon (serverless Postgres) — connection string already
  provisioned, stored in `.env.local` (git-ignored)
- **Auth**: Auth.js (NextAuth v5), Credentials provider — the owner creates
  the 6 carpenter accounts directly; no self-service signup
- **File storage**: Vercel Blob (project photos, documents)
- **Deployment target**: Vercel

## Data model

```
users
  id, name, email, password_hash, role ('owner' | 'carpenter'),
  avatar_url, phone, created_at

projects
  id, name, address, description,
  status ('planned' | 'active' | 'completed'),
  start_date, end_date, created_at

project_assignments
  project_id, user_id            -- who is on the job

schedule_entries
  id, project_id, user_id, date, start_time, end_time
                                  -- the calendar planning grid

time_entries
  id, user_id, project_id, type ('work' | 'break'),
  started_at, ended_at (nullable while open)
                                  -- an employee's current status (working /
                                  -- on break / not started / finished) is
                                  -- derived from their latest open entry,
                                  -- never stored as a separate field

tasks
  id, project_id, title, status ('not_started' | 'in_progress' | 'completed'),
  position, assigned_to (nullable, user_id)

project_photos
  id, project_id, user_id, blob_url, note, created_at

project_documents
  id, project_id, uploaded_by, blob_url, filename, created_at

project_notes
  id, project_id, user_id, body, created_at
```

All tables besides `users` carry `created_at`/`updated_at` as standard
housekeeping columns (omitted above for brevity).

## Application structure

- Route groups split by role: `app/(owner)/...` and `app/(carpenter)/...`.
  `middleware.ts` reads the session and redirects a user attempting to reach
  the wrong group — this is enforcement, not just navigation convenience.
- All data access goes through one layer, `lib/data/*.ts`. No route,
  page, or server action queries the database directly. Every function in
  this layer takes the authenticated session as an argument and enforces
  scope itself, e.g.:
  - `getMyHours(session)` — only ever returns `session.user.id`'s entries;
    there is no code path that accepts an arbitrary user id.
  - `getProjectDetail(session, projectId)` — for a carpenter session, throws
    unless `session.user.id` is in that project's assignments; for an owner
    session, always allowed.
- Mutations are Next.js server actions colocated with the route that uses
  them, and they call into the same `lib/data` layer — so the permission
  check is written once and can't be bypassed by adding a new call site.

## Design system

- Adopt the Tailwind token structure already established in the pasted
  mockups (semantic naming — `primary`, `surface`, `on-surface`,
  `surface-container-*`, etc. — plus the existing spacing scale `gutter`,
  `base`, `container-padding`, `section-gap` and type scale
  `display`/`headline-lg`/`title-lg`/`body-lg`/`body-md`/`label-md`).
- Restrain the palette relative to the mockups: keep the primary blue as the
  only active accent; the mockups' secondary (indigo) and tertiary (orange)
  hues are not used in Phase 1 UI. `error` red is reserved for genuine
  alerts — overdue projects, missing time registrations.
- Font: Inter. Icons: Material Symbols Outlined, matching the mockups.
- Product name throughout: **Normann & Hansen** (not "Nordic Craft," which
  only appeared in stray alt-text/an earlier draft title in the mockups).

## Phase 1 screens

### Owner Dashboard
Answers: "what is happening today?" — understandable in ~10 seconds.
- Header: "Godmorgen, {name}" + subtitle.
- Four summary cards: employees on shift (`x / 6`), active projects count,
  hours logged today, missing registrations count.
- **Dagens hold** (today's team): one row per employee — photo/initials,
  name, status (working/break/not started/finished/absent), current
  project, start time. Status derived from `time_entries` as described
  above.
- **Dagens projekter** (today's projects): cards for each project active
  today — name, address, assigned employees, working hours window. No
  financial data.
- **Needs attention**: short list of actionable alerts (missing time entry,
  a new project note, a project starting tomorrow). Minimal by design — not
  a general activity feed.

### Owner Calendar / Planning
Answers: "where should everyone work?"
- Weekly grid: employees as rows, weekdays as columns, each cell a project
  assignment block (project name + time window).
- Interactions: drag an assignment between days/employees, click to edit,
  assign multiple employees to one project, create/remove an assignment,
  change working hours.
- Navigation: Today button, previous/next week, week selector. Primary
  action: "Planlæg arbejde."

### Owner Projects (list)
Answers: "what's happening across all jobs?"
- Header + "Nyt projekt" button, search field, status filters (Alle /
  Aktive / Kommende / Afsluttede).
- Project cards: name, job description, status, start/end dates, assigned
  team, total registered hours. No project economics/financials.

### Project detail
Six tabs, all in Phase 1 scope:
- **Overblik** — description, address, dates, assigned employees, today's
  on-site team, simple progress indicator, recent activity.
- **Opgaver** — task list with status; owner can add/edit/assign/reorder/
  mark complete.
- **Timer** — hours registered on this project, per employee and total,
  filterable by week.
- **Billeder** — photo gallery (image, employee, date, optional note),
  large-preview open.
- **Dokumenter** — simple file list (drawings, PDFs, work descriptions).
- **Noter** — notes/comments from owner and employees, owner can add
  comments.

## Error handling

- Drag-and-drop calendar reassignment and task-status toggles use
  optimistic UI updates that roll back with a toast on failure, reusing the
  toast pattern already present in the mockups.
- Project creation/edit is a standard validated form (required name,
  address, dates before submit is enabled).

## Testing strategy (Phase 1)

The highest-risk area is permission enforcement, so it gets the most
deliberate coverage:
- Integration tests on the `lib/data` layer asserting scope is enforced —
  e.g. a non-owner session calling an owner-only data function is rejected,
  regardless of what the UI would have shown.
- Component tests for the calendar's drag-and-drop reassignment logic.
- No end-to-end suite yet — not warranted at this size; revisit once the
  core screens exist.

## Open questions / deferred decisions

- Permission enforcement is app-layer only for Phase 1 (no Postgres
  row-level security). Could be added later as defense-in-depth if desired,
  but isn't necessary given the centralized data-access layer.
