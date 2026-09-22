# Carpenter time registration redesign — batch hour entry ("Tælleplade")

## Overview

Replaces the carpenter's live clock-in/pause/clock-out flow with a
self-reported, batch-style entry: pick which project(s) and/or
ekstraopgave(r) you worked on today, dial in the hours for each with a
`−`/`+` stepper (0.5t steps), and save the whole day at once. No running
timer, no breaks to start/end. Approved in the visual companion +
`Artifact` mockups earlier this session (https://claude.ai/artifact/6p4y9NRbjUifW8mwjcZfLq).

**Goal:** let a carpenter log "4t on Villavej 12, 2,5t on the Døråbning
ekstraopgave" in a few taps, any time of day, and revise it later the same
day if they forgot something — without ever starting or stopping a clock.

**Non-goals:** offline support, editing a *past* day (only "today" is
editable by the carpenter — historical corrections stay an owner-only
action via the existing Timer review table), changing how the owner
reviews/approves time entries (unchanged), changing `bonusEligible`
semantics (unchanged — still `false` iff `extraWorkCaseId` is set).

## Data model

No schema change. Each saved (project-or-case, hours) pair is one
`time_entries` row, same table, same columns. The only change is how
`started_at`/`ended_at` are produced: since nothing tracks a real clock
anymore, they're synthesized —

- `started_at` = that day at a fixed anchor, `07:00` Copenhagen local
  (via `lib/time.ts`'s existing helpers)
- `ended_at` = `started_at + hours × 60 minutes`

Multiple entries on the same day will have "overlapping" synthetic
timestamps (e.g. two entries both starting at 07:00). This is fine:
every consumer of `time_entries` (`getProjectHours`, `getMyWeekHours`,
`getTodayTotalMinutes`, the Timer review table, `getExtraWorkCaseHours`)
sums `ended_at − started_at` **per row**, never measures overlap between
rows, so duration math stays correct. `type` stays `"work"` always (no
more `"break"` rows are ever created going forward — old historical
`"break"` rows are left alone, untouched by this change).

## Backend (`lib/data/time-entries.ts`)

**Removed:** `clockIn`, `startBreak`, `endBreak`, `clockOut`,
`getOpenEntry`, `getMyStatus`, `deriveStatus`, the `TeamMemberStatus`
5-value type.

**Added:**

```ts
type DailyLogStatus = "logged" | "not_started" | "absent";

type DayEntryInput = {
  projectId?: number;        // normal project/Etape/Blok work
  extraWorkCaseId?: number;  // mutually exclusive with projectId
  hours: number;             // > 0, in 0.5 steps
};

/** Self-scoped: today's (or a given date's) saved entries for the caller,
 *  grouped by project/case, plus the day's status and whether it's locked. */
async function getMyDayStatus(session: AppSession, date?: string): Promise<{
  status: DailyLogStatus;
  date: string;
  entries: { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number }[];
  totalMinutesToday: number;
  locked: boolean; // true if any of today's entries are already approved
  scheduledProjects: { id: number; name: string }[];
}>

/** Reconciles the caller's time_entries for `date` against `items`:
 *  updates matching rows (by projectId/extraWorkCaseId), inserts new
 *  ones, deletes rows for items no longer present. Throws a Danish
 *  error and changes nothing if any existing row for that date is
 *  already approved ("day locked"), or if `date` isn't today. */
async function saveMyDayEntries(session: AppSession, date: string, items: DayEntryInput[]): Promise<void>
```

**Modified:** `getTodayTeamStatus` (owner-facing, feeds the
dashboard/employee roster) keeps its name and shape but its per-carpenter
`status` field now comes from `deriveDailyLogStatus` (3 values) instead
of `deriveStatus` (5 values) — it already loads today's schedule and
today's `time_entries` per carpenter, so this is a derivation swap, not
a new query.

**Status derivation** (replaces `deriveStatus`):

```ts
function deriveDailyLogStatus(now: Date, scheduledStart: string | null, hasLoggedToday: boolean): DailyLogStatus {
  if (hasLoggedToday) return "logged";
  if (scheduledStart && copenhagenMinutesSinceMidnight(now) - toMinutes(scheduledStart) > 120) return "absent";
  return "not_started";
}
```

Same 120-minute late threshold as today - only input changed (whether
anything's been *saved*, not whether a clock is *currently running*).

## Status model ripple (5 states → 3)

| Old | New | Consumers touched |
|---|---|---|
| `working`, `on_break`, `finished` | `logged` | `lib/status-labels.ts` (labels + badge classes), `components/employees/employee-card.tsx` (just consumes the map, no code change) |
| `not_started` | `not_started` | same |
| `absent` | `absent` | same |

Label copy: `logged` → "Registreret" (was "Arbejder"/"Pause"/"Færdig"
depending on old state).

**Owner dashboard** (`app/(owner)/dashboard/page.tsx`): `onShiftCount`
(`status === "working" || "on_break"`) becomes `loggedCount`
(`status === "logged"`). Copy changes:
- `daily-briefing.tsx`: "PÅ ARBEJDE" → "REGISTRERET I DAG"; "{n} af {m}
  medarbejdere er i gang" → "{n} af {m} medarbejdere har registreret
  timer i dag"
- `summary-cards.tsx`: "Medarbejdere på arbejde" → "Registreret timer i
  dag"

**Employee roster** (`components/employees/employee-roster.tsx`):
`workingCount` → `loggedCount`; "Arbejder nu" → "Registreret i dag".

**`lib/carpenter-home.ts`** (`resolveActiveProjectId`): currently
prefers `openEntry.projectId` (today's live clock session) over the
schedule. With no more open entry, "today's active project" for the
`TodayWorkCard`/`TodaysTasks`/`QuickActions` section becomes: the
earliest-starting scheduled project today, or — if nothing's
scheduled — whichever project/case has the most hours already logged
today, or `null` if neither.

## Frontend

**New component** `components/carpenter/tally-card.tsx` replaces
`components/carpenter/status-card.tsx` (deleted). Implements exactly
the approved mockup: picker-driven add ("Vælg projekt eller opgave"
dashed button → list of not-yet-added assignments/cases →
tap-to-add at a 1t starting value), per-row `−`/`+` stepper (0.5t,
floor 0) plus an explicit `×` remove, running total badge, "Gem timer
for i dag" (disabled at 0 total). Props seed initial state from
`getMyDayStatus`'s `entries` (today's already-saved items, if any) —
**this is what makes "edit after saving" work**: reopening the card
via "Rediger timer" doesn't reset to a scheduled-project default, it
shows what's actually saved, and pressing "Gem timer" again calls the
same `saveMyDayEntriesAction`, which reconciles rather than
duplicates.

If `locked` is true (today's entries already approved), the card
renders read-only: today's saved items as plain rows, no steppers, no
picker, no save button, with "Timerne er godkendt af chefen — kontakt
[owner navn] hvis der er brug for en rettelse."

**`app/(carpenter)/hjem/actions.ts`**: `clockInAction`/
`startBreakAction`/`endBreakAction`/`clockOutAction` deleted, replaced
by `saveMyDayEntriesAction(items: DayEntryInput[])` calling
`saveMyDayEntries(session, today, items)` then `revalidatePath("/hjem")`.

**`app/(carpenter)/hjem/page.tsx`**: swaps `getMyStatus` for
`getMyDayStatus`, `<StatusCard>` for `<TallyCard>`, passes through
`myProjects`/`openExtraWorkCases` (unchanged sources) as the picker's
catalog.

## Edge cases

- **Zero-hour save attempt**: "Gem timer" stays disabled while total is
  0 (already true in the mockup) — no empty saves possible.
- **Removing everything after a previous save**: submitting an empty
  `items` list is valid and deletes all of today's rows (that's just
  "I made a mistake, I didn't actually work today" — allowed as long
  as the day isn't locked).
- **Same project added twice**: can't happen — the picker only offers
  items not already in the list.
- **Editing a locked (approved) day**: refused server-side even if the
  client somehow submits (defense in depth beyond the read-only UI).

## Testing

- `lib/data/time-entries.test.ts`: replace the `clockIn`/`startBreak`/
  `endBreak`/`clockOut`/`getMyStatus` test blocks with coverage for
  `saveMyDayEntries` (insert, update-existing, delete-removed, locked-day
  refusal, non-today refusal) and `getMyDayStatus`/`deriveDailyLogStatus`.
- `components/carpenter/tally-card.test.tsx` (new): picker add/remove,
  stepper floor-at-0, save-disabled-at-zero, pre-fill from saved
  entries, locked read-only rendering.
- Update `components/dashboard/summary-cards.test.tsx` and any
  `daily-briefing`/`employee-roster` tests asserting old status values
  or "på arbejde" copy.
