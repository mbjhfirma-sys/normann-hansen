# Carpenter Time Registration Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the carpenter's live clock-in/pause/clock-out flow with a self-reported batch entry ("Tælleplade"): pick project(s)/ekstraopgave(r) worked on today, dial in hours with a stepper, save the whole day at once, and revise it later the same day.

**Architecture:** No schema change — each (project-or-case, hours) pair becomes one `time_entries` row with synthesized `started_at`/`ended_at` (fixed `07:00` anchor + duration), since nothing tracks a real clock anymore. One reconciling backend function (`saveMyDayEntries`) handles both the initial save and later edits by diffing the submitted list against today's existing rows. The 5-value live status model (`working`/`on_break`/`not_started`/`finished`/`absent`) collapses to 3 (`logged`/`not_started`/`absent`), rippling into the owner's dashboard and employee roster.

**Tech Stack:** Next.js 15 App Router, TypeScript, Drizzle ORM / Neon Postgres, Vitest + Testing Library, Tailwind.

**Spec:** `docs/superpowers/specs/2026-09-22-carpenter-time-registration-redesign-design.md`

## Global Constraints

- All user-facing copy is Danish.
- Tests hit the real Neon dev database — no mocking layer. Every `afterEach` cleans up only the rows its own test created; never a blanket `db.delete(timeEntries)`.
- `lib/time.ts`'s `copenhagenDateString`/`copenhagenDateTimeToUTC`/`copenhagenMinutesSinceMidnight` are the only sanctioned way to reason about "today" or local time — never `new Date().toISOString()`.
- Every `lib/data/*.ts` function takes the caller's session first and enforces its own authorization (owner-only via a local `requireOwner`, or self-scoped via `session.user.id` with no caller-suppliable `userId`).
- Run `npx tsc --noEmit` after every task that touches more than one file — several tasks below intentionally leave call sites needing simultaneous updates.

---

## Task 1: `deriveDailyLogStatus` — the new 3-state status derivation

**Files:**
- Modify: `lib/data/time-entries.ts` (add near the top, above `deriveStatus` which stays for now — removed in Task 10)
- Test: `lib/data/time-entries.test.ts` (new `describe` block, added near the existing `describe("deriveStatus", ...)` block)

**Interfaces:**
- Produces: `export type DailyLogStatus = "logged" | "not_started" | "absent";` and `export function deriveDailyLogStatus(now: Date, scheduledStart: string | null, hasLoggedToday: boolean): DailyLogStatus`

- [ ] **Step 1: Write the failing tests**

Add to `lib/data/time-entries.test.ts`, right after the closing `});` of the existing `describe("deriveStatus", ...)` block (around line 84):

```ts
describe("deriveDailyLogStatus", () => {
  const now = new Date("2026-09-07T10:00:00Z");

  it("is not_started with nothing logged and no schedule", () => {
    expect(deriveDailyLogStatus(now, null, false)).toBe("not_started");
  });

  it("is logged whenever something has been saved today, regardless of schedule", () => {
    expect(deriveDailyLogStatus(now, "07:00", true)).toBe("logged");
    expect(deriveDailyLogStatus(now, null, true)).toBe("logged");
  });

  it("is absent when scheduled more than 2 hours ago with nothing logged", () => {
    expect(deriveDailyLogStatus(now, "07:00", false)).toBe("absent");
  });

  it("is not_started when scheduled less than 2 hours ago with nothing logged", () => {
    // now is 10:00 UTC = 12:00 Copenhagen (UTC+2 in September); scheduled 11:00 is 1h ago
    expect(deriveDailyLogStatus(now, "11:00", false)).toBe("not_started");
  });
});
```

Add `deriveDailyLogStatus` to the existing import block at the top of the test file (the one currently importing `deriveStatus, getTodayTeamStatus, ...`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- lib/data/time-entries.test.ts -t "deriveDailyLogStatus"`
Expected: FAIL — `deriveDailyLogStatus` is not exported.

- [ ] **Step 3: Write the implementation**

In `lib/data/time-entries.ts`, add immediately after the existing `deriveStatus` function (after line 41):

```ts
export type DailyLogStatus = "logged" | "not_started" | "absent";

/**
 * Replaces deriveStatus for the batch-entry model: there's no more "open"
 * entry to distinguish working/on_break/finished, only whether anything's
 * been saved for the day at all. Same 120-minute late threshold as before.
 */
export function deriveDailyLogStatus(now: Date, scheduledStart: string | null, hasLoggedToday: boolean): DailyLogStatus {
  if (hasLoggedToday) return "logged";
  if (scheduledStart) {
    const [schedHours, schedMinutes] = scheduledStart.split(":").map(Number);
    const scheduledMinutes = schedHours * 60 + schedMinutes;
    const nowMinutes = copenhagenMinutesSinceMidnight(now);
    if (nowMinutes - scheduledMinutes > 120) {
      return "absent";
    }
  }
  return "not_started";
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- lib/data/time-entries.test.ts -t "deriveDailyLogStatus"`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts
git commit -m "Add deriveDailyLogStatus, the 3-state replacement for deriveStatus"
```

---

## Task 2: `getMyDayStatus` — read today's saved entries for the caller

**Files:**
- Modify: `lib/data/time-entries.ts`
- Test: `lib/data/time-entries.test.ts`

**Interfaces:**
- Consumes: `deriveDailyLogStatus` (Task 1), `db`, schema tables `timeEntries`/`scheduleEntries`/`projects`/`extraWorkCases` (all already imported in this file), `copenhagenDateString`/`copenhagenDateTimeToUTC` (already imported).
- Produces:
```ts
export type DaySavedEntry = { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number };
export type ScheduledDayProject = { id: number; name: string; startTime: string; endTime: string };
export async function getMyDayStatus(session: AppSession, date?: string): Promise<{
  status: DailyLogStatus;
  date: string;
  entries: DaySavedEntry[];
  totalMinutesToday: number;
  locked: boolean;
  scheduledProjects: ScheduledDayProject[];
}>
```

- [ ] **Step 1: Write the failing test**

Add to `lib/data/time-entries.test.ts`, right after the `deriveDailyLogStatus` describe block from Task 1:

```ts
describe("getMyDayStatus", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("is not_started with nothing saved and nothing scheduled", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSessionFor(carpenter.id);

    const result = await getMyDayStatus(session);
    expect(result.status).toBe("not_started");
    expect(result.entries).toEqual([]);
    expect(result.totalMinutesToday).toBe(0);
    expect(result.locked).toBe(false);
    expect(result.scheduledProjects).toEqual([]);
  });

  it("reflects a saved entry as logged, with hours and name", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject({ name: "Villavej 12" });
    cleanupProjects.push(project.id);
    const today = copenhagenDateString(new Date());
    const startedAt = copenhagenDateTimeToUTC(today, "07:00");
    const endedAt = new Date(startedAt.getTime() + 4 * 3600000);
    await db.insert(timeEntries).values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt });

    const result = await getMyDayStatus(carpenterSessionFor(carpenter.id));
    expect(result.status).toBe("logged");
    expect(result.entries).toEqual([{ projectId: project.id, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }]);
    expect(result.totalMinutesToday).toBe(240);
    expect(result.locked).toBe(false);
  });

  it("reports locked when any of today's entries are already approved", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const today = copenhagenDateString(new Date());
    const startedAt = copenhagenDateTimeToUTC(today, "07:00");
    const endedAt = new Date(startedAt.getTime() + 2 * 3600000);
    await db
      .insert(timeEntries)
      .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt, approvalStatus: "approved" });

    const result = await getMyDayStatus(carpenterSessionFor(carpenter.id));
    expect(result.locked).toBe(true);
  });
});
```

Add `getMyDayStatus`, `copenhagenDateString`, `copenhagenDateTimeToUTC` to the test file's import list (the latter two may need importing from `@/lib/time` if not already present — check the existing import block first; `copenhagenDateString` is likely not yet imported into the test file even though it's used internally by the module under test).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- lib/data/time-entries.test.ts -t "getMyDayStatus"`
Expected: FAIL — `getMyDayStatus` is not exported.

- [ ] **Step 3: Write the implementation**

Add to `lib/data/time-entries.ts`, after `deriveDailyLogStatus`:

```ts
export type DaySavedEntry = { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number };
export type ScheduledDayProject = { id: number; name: string; startTime: string; endTime: string };

export async function getMyDayStatus(session: AppSession, date?: string) {
  const targetDate = date ?? copenhagenDateString(new Date());
  const now = new Date();

  const todaySchedule = await db
    .select({
      startTime: scheduleEntries.startTime,
      endTime: scheduleEntries.endTime,
      projectId: scheduleEntries.projectId,
      projectName: projects.name,
    })
    .from(scheduleEntries)
    .innerJoin(projects, eq(scheduleEntries.projectId, projects.id))
    .where(and(eq(scheduleEntries.userId, session.user.id), eq(scheduleEntries.date, targetDate)));

  const earliestStart = todaySchedule.length > 0 ? [...todaySchedule.map((s) => s.startTime)].sort()[0] : null;

  const dayStart = copenhagenDateTimeToUTC(targetDate, "00:00");
  const dayEnd = copenhagenDateTimeToUTC(targetDate, "23:59");
  const rows = await db
    .select({
      startedAt: timeEntries.startedAt,
      endedAt: timeEntries.endedAt,
      projectId: timeEntries.projectId,
      projectName: projects.name,
      extraWorkCaseId: timeEntries.extraWorkCaseId,
      extraWorkCaseTitle: extraWorkCases.title,
      approvalStatus: timeEntries.approvalStatus,
    })
    .from(timeEntries)
    .innerJoin(projects, eq(timeEntries.projectId, projects.id))
    .leftJoin(extraWorkCases, eq(timeEntries.extraWorkCaseId, extraWorkCases.id))
    .where(
      and(
        eq(timeEntries.userId, session.user.id),
        eq(timeEntries.type, "work"),
        isNotNull(timeEntries.endedAt),
        gte(timeEntries.startedAt, dayStart),
        lte(timeEntries.startedAt, dayEnd)
      )
    );

  const hasLoggedToday = rows.length > 0;
  const status = deriveDailyLogStatus(now, earliestStart, hasLoggedToday);
  const locked = rows.some((r) => r.approvalStatus === "approved");

  const entries: DaySavedEntry[] = rows.map((r) => ({
    projectId: r.extraWorkCaseId != null ? null : r.projectId,
    extraWorkCaseId: r.extraWorkCaseId,
    name: r.extraWorkCaseId != null ? (r.extraWorkCaseTitle ?? "") : r.projectName,
    hours: (r.endedAt!.getTime() - r.startedAt.getTime()) / 3600000,
  }));
  const totalMinutesToday = entries.reduce((sum, e) => sum + e.hours * 60, 0);

  const scheduledProjects: ScheduledDayProject[] = [
    ...new Map(
      todaySchedule.map((s) => [s.projectId, { id: s.projectId, name: s.projectName, startTime: s.startTime, endTime: s.endTime }])
    ).values(),
  ];

  return { status, date: targetDate, entries, totalMinutesToday, locked, scheduledProjects };
}
```

`isNotNull` is already imported at the top of the file (used elsewhere in `listWeekTimeEntriesForReview`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- lib/data/time-entries.test.ts -t "getMyDayStatus"`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts
git commit -m "Add getMyDayStatus: self-scoped read of today's saved time entries"
```

---

## Task 3: `saveMyDayEntries` — reconcile the day's entries against a submitted list

**Files:**
- Modify: `lib/data/time-entries.ts`
- Test: `lib/data/time-entries.test.ts`

**Interfaces:**
- Consumes: `getExtraWorkCaseById`, `canLogExtraWork` (already imported from `./extra-work`), `projectAssignments` (already imported schema table), `inArray` (already imported from drizzle-orm).
- Produces:
```ts
export type DayEntryInput = { projectId?: number; extraWorkCaseId?: number; hours: number };
export async function saveMyDayEntries(session: AppSession, date: string, items: DayEntryInput[]): Promise<void>
```

- [ ] **Step 1: Write the failing tests**

Add to `lib/data/time-entries.test.ts`, after the `getMyDayStatus` describe block:

```ts
describe("saveMyDayEntries", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) {
      await deleteAllAssignmentsForProject(id);
      await deleteTestProject(id);
    }
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("inserts one row per submitted item, computing started/ended from a fixed anchor plus hours", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);

    const status = await getMyDayStatus(session, today);
    expect(status.entries).toEqual([{ projectId: project.id, extraWorkCaseId: null, name: project.name, hours: 4 }]);
  });

  it("rejects normal work against a project the carpenter is not assigned to", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await expect(saveMyDayEntries(session, today, [{ projectId: project.id, hours: 2 }])).rejects.toThrow("Not authorized");
  });

  it("derives the project from an extra-work case and marks it non-bonus-eligible", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Flyt dør" });

    try {
      await saveMyDayEntries(session, today, [{ extraWorkCaseId: workCase.id, hours: 3 }]);
      const [row] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      expect(row.projectId).toBe(project.id);
      expect(row.extraWorkCaseId).toBe(workCase.id);
      expect(row.bonusEligible).toBe(false);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });

  it("updates an existing row's hours on a second save instead of duplicating it", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 6.5 }]);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(1);
    expect((rows[0].endedAt!.getTime() - rows[0].startedAt.getTime()) / 3600000).toBe(6.5);
  });

  it("deletes a row for an item no longer present in the submitted list", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const projectA = await createTestProject({ name: "A" });
    cleanupProjects.push(projectA.id);
    const projectB = await createTestProject({ name: "B" });
    cleanupProjects.push(projectB.id);
    await db.insert(projectAssignments).values([
      { projectId: projectA.id, userId: carpenter.id },
      { projectId: projectB.id, userId: carpenter.id },
    ]);
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [
      { projectId: projectA.id, hours: 2 },
      { projectId: projectB.id, hours: 3 },
    ]);
    await saveMyDayEntries(session, today, [{ projectId: projectA.id, hours: 2 }]);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].projectId).toBe(projectA.id);
  });

  it("refuses to change anything once a day's entries are approved", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    const [row] = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    await db.update(timeEntries).set({ approvalStatus: "approved" }).where(eq(timeEntries.id, row.id));

    await expect(saveMyDayEntries(session, today, [{ projectId: project.id, hours: 5 }])).rejects.toThrow(
      "allerede godkendt"
    );
    const unchanged = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect((unchanged[0].endedAt!.getTime() - unchanged[0].startedAt.getTime()) / 3600000).toBe(4);
  });

  it("refuses to edit a date other than today", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSessionFor(carpenter.id);

    await expect(saveMyDayEntries(session, "2020-01-01", [])).rejects.toThrow("Kun dagens timer");
  });

  it("accepts an empty list, deleting every entry for the day", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });
    const session = carpenterSessionFor(carpenter.id);
    const today = copenhagenDateString(new Date());

    await saveMyDayEntries(session, today, [{ projectId: project.id, hours: 4 }]);
    await saveMyDayEntries(session, today, []);

    const rows = await db.select().from(timeEntries).where(eq(timeEntries.userId, carpenter.id));
    expect(rows).toHaveLength(0);
  });
});
```

Add `saveMyDayEntries` to the test file's top `import { ... } from "./time-entries";` block (alongside `deriveDailyLogStatus`, `getMyDayStatus`, `copenhagenDateString`, `copenhagenDateTimeToUTC` already added by Tasks 1-2).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- lib/data/time-entries.test.ts -t "saveMyDayEntries"`
Expected: FAIL — `saveMyDayEntries` is not exported.

- [ ] **Step 3: Write the implementation**

Add to `lib/data/time-entries.ts`, after `getMyDayStatus`:

```ts
export type DayEntryInput = { projectId?: number; extraWorkCaseId?: number; hours: number };

function dayEntryKey(projectId: number | null, extraWorkCaseId: number | null): string {
  return extraWorkCaseId != null ? `extra:${extraWorkCaseId}` : `project:${projectId}`;
}

/**
 * Reconciles the caller's time_entries for `date` against `items`: updates
 * matching rows' hours (by project or case), inserts new ones, deletes rows
 * for items no longer present. This is the single function behind both the
 * first save of the day and any later edit - calling it again with a
 * different list just reconciles against whatever's already there.
 */
export async function saveMyDayEntries(session: AppSession, date: string, items: DayEntryInput[]): Promise<void> {
  if (date !== copenhagenDateString(new Date())) {
    throw new Error("Kun dagens timer kan redigeres");
  }

  const dayStart = copenhagenDateTimeToUTC(date, "00:00");
  const dayEnd = copenhagenDateTimeToUTC(date, "23:59");
  const existing = await db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.userId, session.user.id),
        eq(timeEntries.type, "work"),
        gte(timeEntries.startedAt, dayStart),
        lte(timeEntries.startedAt, dayEnd)
      )
    );

  if (existing.some((e) => e.approvalStatus === "approved")) {
    throw new Error("Dagens timer er allerede godkendt og kan ikke længere ændres");
  }

  const existingByKey = new Map(existing.map((e) => [dayEntryKey(e.projectId, e.extraWorkCaseId), e]));
  const keptKeys = new Set<string>();

  for (const item of items) {
    if (item.hours <= 0) continue;

    let resolvedProjectId: number;
    let resolvedExtraWorkCaseId: number | null;
    let bonusEligible: boolean;

    if (item.extraWorkCaseId != null) {
      const workCase = await getExtraWorkCaseById(item.extraWorkCaseId);
      if (!workCase) throw new Error("Ekstraopgave findes ikke");
      const allowed = await canLogExtraWork(session.user.id, workCase.projectId);
      if (!allowed) throw new Error("Not authorized");
      resolvedProjectId = workCase.projectId;
      resolvedExtraWorkCaseId = workCase.id;
      bonusEligible = false;
    } else {
      if (item.projectId == null) throw new Error("Projekt eller ekstraopgave er påkrævet");
      const [assignment] = await db
        .select()
        .from(projectAssignments)
        .where(and(eq(projectAssignments.projectId, item.projectId), eq(projectAssignments.userId, session.user.id)))
        .limit(1);
      if (!assignment) throw new Error("Not authorized");
      resolvedProjectId = item.projectId;
      resolvedExtraWorkCaseId = null;
      bonusEligible = true;
    }

    const key = dayEntryKey(resolvedProjectId, resolvedExtraWorkCaseId);
    keptKeys.add(key);
    const startedAt = copenhagenDateTimeToUTC(date, "07:00");
    const endedAt = new Date(startedAt.getTime() + item.hours * 3600000);
    const existingRow = existingByKey.get(key);

    if (existingRow) {
      await db.update(timeEntries).set({ startedAt, endedAt }).where(eq(timeEntries.id, existingRow.id));
    } else {
      await db.insert(timeEntries).values({
        userId: session.user.id,
        projectId: resolvedProjectId,
        type: "work",
        startedAt,
        endedAt,
        extraWorkCaseId: resolvedExtraWorkCaseId,
        bonusEligible,
      });
    }
  }

  const toDelete = existing.filter((e) => !keptKeys.has(dayEntryKey(e.projectId, e.extraWorkCaseId)));
  if (toDelete.length > 0) {
    await db.delete(timeEntries).where(
      inArray(
        timeEntries.id,
        toDelete.map((e) => e.id)
      )
    );
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- lib/data/time-entries.test.ts -t "saveMyDayEntries"`
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts
git commit -m "Add saveMyDayEntries: reconciling save for the carpenter batch entry flow"
```

---

## Task 4: Flip `getTodayTeamStatus` to the 3-state model; shrink `lib/status-labels.ts`

**Files:**
- Modify: `lib/data/time-entries.ts:53-114` (the `getTodayTeamStatus` function)
- Modify: `lib/status-labels.ts`
- Test: `lib/data/time-entries.test.ts` (rewrite the existing `describe("getTodayTeamStatus / getProjectHours", ...)` block)

**Interfaces:**
- Consumes: `deriveDailyLogStatus` (Task 1)
- Produces: `getTodayTeamStatus`'s return type changes from `{ user, status: TeamMemberStatus, currentProjectName, currentProjectId, startTime }` to `{ user, status: DailyLogStatus, currentProjectName, currentProjectId }` (the `startTime` field is dropped - grep confirms no caller reads it). `TEAM_MEMBER_STATUS_LABELS`/`_DOT_CLASSES`/`_BADGE_CLASSES` in `lib/status-labels.ts` go from 5 keys to 3, keyed by `DailyLogStatus` instead of `TeamMemberStatus`.

- [ ] **Step 1: Rewrite the failing test**

Replace the entire `describe("getTodayTeamStatus / getProjectHours", ...)` block (currently lines 86-127 of `lib/data/time-entries.test.ts`) with:

```ts
describe("getTodayTeamStatus", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    assertTestDatabase();
    for (const id of cleanupUsers) await db.delete(timeEntries).where(eq(timeEntries.userId, id));
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("shows a carpenter with a saved entry as logged", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const startedAt = new Date();
    startedAt.setHours(startedAt.getHours() - 4);
    const endedAt = new Date();
    const [entry] = await db
      .insert(timeEntries)
      .values({ userId: carpenter.id, projectId: project.id, type: "work", startedAt, endedAt })
      .returning();

    const teamStatus = await getTodayTeamStatus(ownerSession(owner.id));
    const row = teamStatus.find((s) => s.user.id === carpenter.id);
    expect(row?.status).toBe("logged");
    expect(row?.currentProjectName).toBe(project.name);

    const hours = await getProjectHours(ownerSession(owner.id), project.id);
    const carpenterHours = hours.entries.find((h) => h.userId === carpenter.id);
    expect(carpenterHours?.totalMinutes).toBeGreaterThanOrEqual(239);
  });

  it("shows a carpenter with nothing logged and no schedule as not_started", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const teamStatus = await getTodayTeamStatus(ownerSession(owner.id));
    const row = teamStatus.find((s) => s.user.id === carpenter.id);
    expect(row?.status).toBe("not_started");
    expect(row?.currentProjectName).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- lib/data/time-entries.test.ts -t "getTodayTeamStatus"`
Expected: FAIL — `row?.status` is `"working"`, not `"logged"` (old derivation still in place).

- [ ] **Step 3: Update the implementation**

In `lib/data/time-entries.ts`, replace the body of `getTodayTeamStatus` (the `return carpenters.map(...)` block, currently around lines 88-114) with:

```ts
  return carpenters.map((carpenter) => {
    const schedule = todaySchedule.find((s) => s.userId === carpenter.id);
    const entries = todayEntriesData.filter((e) => e.userId === carpenter.id);
    const hasLoggedToday = entries.length > 0;
    const status = deriveDailyLogStatus(now, schedule?.startTime ?? null, hasLoggedToday);
    const latest = [...entries].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0];

    return {
      user: { id: carpenter.id, name: carpenter.name, avatarUrl: carpenter.avatarUrl },
      status,
      currentProjectName: latest?.projectName ?? schedule?.projectName ?? null,
      currentProjectId: latest?.projectId ?? schedule?.projectId ?? null,
    };
  });
```

The query just above it (building `todayEntriesData`) currently filters by date range only, across all `type` values — narrow it to `type: "work"` since break rows no longer factor into "logged" and this function no longer needs to distinguish them. Find this line inside `getTodayTeamStatus`:

```ts
    .where(and(gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));
```

Replace with:

```ts
    .where(and(eq(timeEntries.type, "work"), gte(timeEntries.startedAt, todayStart), lte(timeEntries.startedAt, todayEnd)));
```

Then update `lib/status-labels.ts` in full:

```ts
import type { DailyLogStatus } from "@/lib/data/time-entries";

export const TEAM_MEMBER_STATUS_LABELS: Record<DailyLogStatus, string> = {
  logged: "Registreret",
  not_started: "Ikke registreret",
  absent: "Fraværende",
};

export const TEAM_MEMBER_STATUS_DOT_CLASSES: Record<DailyLogStatus, string> = {
  logged: "bg-primary",
  not_started: "bg-outline-variant",
  absent: "bg-error",
};

/** Background + text pair for a filled status pill (badge-style, not just a dot). */
export const TEAM_MEMBER_STATUS_BADGE_CLASSES: Record<DailyLogStatus, string> = {
  logged: "bg-primary-fixed text-primary",
  not_started: "bg-surface-container text-on-surface-variant",
  absent: "bg-error-container text-error",
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- lib/data/time-entries.test.ts -t "getTodayTeamStatus"`
Expected: PASS (2 tests)

Run: `npx tsc --noEmit`
Expected: errors in `components/employees/employee-card.tsx`, `app/(owner)/medarbejdere/[id]/oversigt/page.tsx`, `app/(owner)/dashboard/page.tsx`, `components/employees/employee-roster.tsx` — these are expected and fixed in Task 5. `components/carpenter/status-card.tsx` and `components/carpenter/status-card.test.tsx` will also error (they import `getMyStatus`/`TeamMemberStatus`, removed in Task 10) — expected until Tasks 7-10.

- [ ] **Step 5: Commit**

```bash
git add lib/data/time-entries.ts lib/data/time-entries.test.ts lib/status-labels.ts
git commit -m "Switch getTodayTeamStatus and status labels to the 3-state DailyLogStatus model"
```

---

## Task 5: Dashboard and employee roster — rename onShiftCount/workingCount, update copy

**Files:**
- Modify: `app/(owner)/dashboard/page.tsx:43,53,60`
- Modify: `components/dashboard/daily-briefing.tsx`
- Modify: `components/dashboard/summary-cards.tsx`
- Modify: `components/employees/employee-roster.tsx:17,47-48`
- Test: `components/dashboard/summary-cards.test.tsx`

**Interfaces:**
- Consumes: `getTodayTeamStatus`'s new `status: DailyLogStatus` field (Task 4).
- Produces: `SummaryCardsProps.onShiftCount` renamed to `loggedCount`; `DailyBriefing`'s `onShiftCount` prop renamed to `loggedCount`.

- [ ] **Step 1: Update the failing test**

In `components/dashboard/summary-cards.test.tsx`, replace every `onShiftCount={5}` with `loggedCount={5}` (3 occurrences), and in the second test add an assertion for the new label:

```ts
    expect(screen.getByText("Medarbejdere på arbejde")).toBeInTheDocument();
```

becomes:

```ts
    expect(screen.getByText("Registreret timer i dag")).toBeInTheDocument();
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- components/dashboard/summary-cards.test.tsx`
Expected: FAIL — TypeScript error (unknown prop `loggedCount`) and the old label text no longer matches once Step 3 lands; run this after Step 1 alone to confirm it fails on the missing prop/label first.

- [ ] **Step 3: Update the implementation**

In `components/dashboard/summary-cards.tsx`, rename `onShiftCount` to `loggedCount` in both the `SummaryCardsProps` interface and the function's destructured parameters and its one usage, and change the label:

```ts
interface SummaryCardsProps {
  loggedCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  totalMinutesToday: number;
  missingRegistrationsCount: number;
}
```

```tsx
export function SummaryCards({
  loggedCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      <div className={CARD_CLASSES}>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Registreret timer i dag</p>
        <div className="flex items-baseline gap-1">
          <p className="font-title-lg text-title-lg font-bold text-on-surface">{loggedCount}</p>
          <span className="font-title-lg text-title-lg text-on-surface-variant font-medium">/ {totalCarpenters}</span>
        </div>
      </div>
```

(the rest of the file is unchanged — only this card's label and the prop name/usage change).

In `components/dashboard/daily-briefing.tsx`, rename `onShiftCount` to `loggedCount` throughout and update copy:

```tsx
export function DailyBriefing({
  dayLabel,
  loggedCount,
  totalCarpenters,
  activeProjectsCount,
  notificationCount,
}: {
  dayLabel: string;
  loggedCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  notificationCount: number;
}) {
  const attentionSentence =
    notificationCount === 0
      ? "Ingen sager kræver din opmærksomhed lige nu."
      : notificationCount === 1
        ? "1 sag kræver din opmærksomhed — se klokken øverst til højre."
        : `${notificationCount} sager kræver din opmærksomhed — se klokken øverst til højre.`;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-primary to-primary-container p-6 text-on-primary flex flex-col sm:flex-row justify-between sm:items-center gap-6">
      <div className="max-w-2xl">
        <p className="font-label-md text-label-md text-on-primary-fixed uppercase tracking-wider mb-2">
          Dagens overblik · {dayLabel}
        </p>
        <p className="font-body-lg text-body-lg leading-relaxed">
          {loggedCount} af {totalCarpenters} medarbejdere har registreret timer i dag. {attentionSentence}
        </p>
      </div>
      <div className="flex gap-3 shrink-0">
        <div className="bg-white/15 rounded-xl px-5 py-3 text-center">
          <div className="font-headline-md text-headline-md font-bold">
            {loggedCount}/{totalCarpenters}
          </div>
          <div className="font-label-md text-[10px] text-on-primary-fixed">REGISTRERET I DAG</div>
        </div>
        <div className="bg-white/15 rounded-xl px-5 py-3 text-center">
          <div className="font-headline-md text-headline-md font-bold">{activeProjectsCount}</div>
          <div className="font-label-md text-[10px] text-on-primary-fixed">PROJEKTER</div>
        </div>
      </div>
    </div>
  );
}
```

In `app/(owner)/dashboard/page.tsx`, rename the local variable and both prop usages:

```ts
  const activeProjectsCount = allProjects.filter((p) => p.status === "active").length;
  const loggedCount = teamStatus.filter((t) => t.status === "logged").length;
```

```tsx
      <DailyBriefing
        dayLabel={formatCopenhagenDayLabel(new Date())}
        loggedCount={loggedCount}
        totalCarpenters={teamStatus.length}
        activeProjectsCount={activeProjectsCount}
        notificationCount={notifications.length}
      />

      <SummaryCards
        loggedCount={loggedCount}
        totalCarpenters={teamStatus.length}
        activeProjectsCount={activeProjectsCount}
        totalMinutesToday={totalMinutesToday}
        missingRegistrationsCount={missingRegistrations.length}
      />
```

In `components/employees/employee-roster.tsx`, rename `workingCount` to `loggedCount`, update its filter and label, and drop the now-inaccurate "i realtid":

```ts
  const loggedCount = employees.filter((e) => e.status === "logged").length;
```

```tsx
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            {employees.length} håndværker{employees.length === 1 ? "" : "e"} &middot; team-overblik
          </p>
```

```tsx
        <div className="bg-surface-container-lowest border border-surface-variant rounded-2xl p-4">
          <div className="font-headline-md text-[22px] font-extrabold text-primary leading-none">{loggedCount}</div>
          <div className="font-label-md text-label-md text-on-surface-variant mt-1">Registreret i dag</div>
        </div>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm run test -- components/dashboard/summary-cards.test.tsx`
Expected: PASS (3 tests)

Run: `npm run test -- components/employees/employee-roster.test.tsx`
Expected: FAIL — this test file still uses `status: "working"` fixtures and asserts `"Arbejder nu"`; fix it now:

In `components/employees/employee-roster.test.tsx`, change all three fixture `status: "working"` values to `status: "logged"`, and update the assertion:

```ts
    expect(screen.getByText("2")).toBeInTheDocument(); // logged today
```

(comment-only change; the assertion itself already just checks for text `"2"`, which still holds with 2 fixtures at `status: "logged"`). No other line in this test file needs to change since it never asserted the "Arbejder nu" label text directly.

Run: `npm run test -- components/employees/employee-roster.test.tsx`
Expected: PASS (3 tests)

Run: `npx tsc --noEmit`
Expected: remaining errors only in `components/employees/employee-card.tsx` (none — it doesn't reference removed exports directly, just the `TeamMemberStatus` import for its own prop type) — check this file specifically:

`components/employees/employee-card.tsx` imports `type { TeamMemberStatus } from "@/lib/data/time-entries"` for its own `Employee.status` field type. Change this import to `DailyLogStatus`:

```ts
import type { DailyLogStatus } from "@/lib/data/time-entries";
```

and in the `Employee` interface, change `status: TeamMemberStatus;` to `status: DailyLogStatus;`.

Run: `npx tsc --noEmit`
Expected: remaining errors only in `components/carpenter/status-card.tsx`/`.test.tsx` (expected, fixed in Tasks 7 and 10) and `app/(owner)/medarbejdere/[id]/oversigt/page.tsx` if it has its own local status type reference — check it:

```bash
grep -n "TeamMemberStatus" "app/(owner)/medarbejdere/[id]/oversigt/page.tsx"
```

If this returns a match, it's only importing `TEAM_MEMBER_STATUS_LABELS`/`_DOT_CLASSES` (no type import) per the earlier grep in this plan's research — no change needed there.

- [ ] **Step 5: Commit**

```bash
git add "app/(owner)/dashboard/page.tsx" components/dashboard/daily-briefing.tsx components/dashboard/summary-cards.tsx components/dashboard/summary-cards.test.tsx components/employees/employee-roster.tsx components/employees/employee-roster.test.tsx components/employees/employee-card.tsx
git commit -m "Rename onShiftCount/workingCount to loggedCount, update dashboard/roster copy"
```

---

## Task 6: `lib/carpenter-home.ts` — active-project resolution without an open entry

**Files:**
- Modify: `lib/carpenter-home.ts`
- Test: `lib/carpenter-home.test.ts`

**Interfaces:**
- Produces:
```ts
export function resolveActiveProjectId(
  todaySchedule: { projectId: number }[],
  loggedEntries: { projectId: number | null; extraWorkCaseId: number | null; hours: number }[]
): number | null

export function resolveDefaultDayEntry(
  scheduledProjects: { id: number; startTime: string; endTime: string }[]
): { projectId: number; hours: number } | null
```

- [ ] **Step 1: Write the failing tests**

Replace the entire contents of `lib/carpenter-home.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { resolveActiveProjectId, resolveDefaultDayEntry } from "./carpenter-home";

describe("resolveActiveProjectId", () => {
  it("prefers the earliest-starting scheduled project when one exists", () => {
    const todaySchedule = [{ projectId: 1 }, { projectId: 2 }];
    expect(resolveActiveProjectId(todaySchedule, [])).toBe(1);
  });

  it("falls back to the normal-work entry with the most hours logged today when nothing is scheduled", () => {
    const loggedEntries = [
      { projectId: 1, extraWorkCaseId: null, hours: 2 },
      { projectId: 2, extraWorkCaseId: null, hours: 5 },
    ];
    expect(resolveActiveProjectId([], loggedEntries)).toBe(2);
  });

  it("ignores extra-work entries in the logged-hours fallback", () => {
    // The case's own project isn't necessarily one the carpenter is directly
    // assigned to - using it here would 401 the crew/tasks/materials fetch.
    const loggedEntries = [{ projectId: 99, extraWorkCaseId: 5, hours: 8 }];
    expect(resolveActiveProjectId([], loggedEntries)).toBeNull();
  });

  it("returns null when nothing is scheduled and nothing normal is logged", () => {
    expect(resolveActiveProjectId([], [])).toBeNull();
  });
});

describe("resolveDefaultDayEntry", () => {
  it("returns null when nothing is scheduled today", () => {
    expect(resolveDefaultDayEntry([])).toBeNull();
  });

  it("suggests the earliest-starting scheduled project, with hours rounded to the nearest half-hour", () => {
    const scheduled = [
      { id: 2, startTime: "13:00", endTime: "17:00" },
      { id: 1, startTime: "07:00", endTime: "15:15" },
    ];
    expect(resolveDefaultDayEntry(scheduled)).toEqual({ projectId: 1, hours: 8 });
  });

  it("floors a suggestion below half an hour up to 0.5t", () => {
    const scheduled = [{ id: 1, startTime: "07:00", endTime: "07:10" }];
    expect(resolveDefaultDayEntry(scheduled)).toEqual({ projectId: 1, hours: 0.5 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- lib/carpenter-home.test.ts`
Expected: FAIL — old `resolveActiveProjectId` signature takes `(openEntry, todaySchedule)`, and `resolveDefaultDayEntry` doesn't exist.

- [ ] **Step 3: Write the implementation**

Replace the entire contents of `lib/carpenter-home.ts`:

```ts
// Pure helpers for app/(carpenter)/hjem/page.tsx, split out so they can be
// unit tested independently of the server component (which needs a live
// session/DB to render).

/**
 * Resolve which project the carpenter's "Dagens Arbejde" / "Dagens Opgaver"
 * cards should show: the earliest-starting project scheduled for today, or -
 * if nothing's scheduled - whichever normal-project entry already has the
 * most hours logged today, or null when neither applies.
 *
 * Extra-work entries are excluded from the logged-hours fallback: a case's
 * projectId is whichever tree node the case itself targets (set server-side
 * in saveMyDayEntries), which isn't necessarily a node the carpenter is
 * directly assigned to - getProjectAssignees/listTasks/listProjectMaterialRequests
 * would then throw "Not authorized" for it.
 */
export function resolveActiveProjectId(
  todaySchedule: { projectId: number }[],
  loggedEntries: { projectId: number | null; extraWorkCaseId: number | null; hours: number }[]
): number | null {
  if (todaySchedule[0]) return todaySchedule[0].projectId;

  const normalEntries = loggedEntries.filter(
    (e): e is { projectId: number; extraWorkCaseId: null; hours: number } => e.extraWorkCaseId == null && e.projectId != null
  );
  if (normalEntries.length === 0) return null;
  return [...normalEntries].sort((a, b) => b.hours - a.hours)[0].projectId;
}

function scheduleMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * When nothing's been saved yet today, suggest the tally card start out
 * pre-filled with today's earliest-starting scheduled project, at the
 * scheduled shift's own length (rounded to the nearest half-hour, floored at
 * 0.5t) - a friendlier starting point than an empty card or an arbitrary 1t.
 */
export function resolveDefaultDayEntry(
  scheduledProjects: { id: number; startTime: string; endTime: string }[]
): { projectId: number; hours: number } | null {
  if (scheduledProjects.length === 0) return null;
  const earliest = [...scheduledProjects].sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
  const minutes = scheduleMinutes(earliest.endTime) - scheduleMinutes(earliest.startTime);
  const hours = Math.max(0.5, Math.round(minutes / 30) * 0.5);
  return { projectId: earliest.id, hours };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- lib/carpenter-home.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/carpenter-home.ts lib/carpenter-home.test.ts
git commit -m "Rework resolveActiveProjectId for batch entry; add resolveDefaultDayEntry"
```

---

## Task 7: `TallyCard` component — the new time-entry UI

**Files:**
- Create: `components/carpenter/tally-card.tsx`
- Create: `components/carpenter/tally-card.test.tsx`

**Interfaces:**
- Consumes: `saveMyDayEntriesAction` (from `app/(carpenter)/hjem/actions.ts`, produced in Task 8 - this task's test mocks it, matching the existing `status-card.test.tsx` pattern of mocking the actions module).
- Produces:
```tsx
interface TallyCardProps {
  status: "logged" | "not_started" | "absent";
  savedEntries: { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number }[];
  locked: boolean;
  ownerName: string | null;
  myProjects: { id: number; name: string }[];
  openExtraWorkCases: { id: number; title: string; projectName: string }[];
  defaultEntry: { projectId: number; hours: number } | null;
}
export function TallyCard(props: TallyCardProps): JSX.Element
```

**Expected transient state:** this task's `tally-card.tsx` imports `saveMyDayEntriesAction` from `app/(carpenter)/hjem/actions.ts`, which doesn't export that name until Task 8. `npx tsc --noEmit` will show exactly one new error (that import) between this task's commit and Task 8's — this is expected and not a defect to fix here; the vitest test suite is unaffected since `vi.mock("@/app/(carpenter)/hjem/actions", ...)` replaces the module before it's resolved against the real file's exports. Do not run `npx tsc --noEmit` as a gate for this task.

- [ ] **Step 1: Write the failing tests**

Create `components/carpenter/tally-card.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TallyCard } from "./tally-card";
import { saveMyDayEntriesAction } from "@/app/(carpenter)/hjem/actions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/app/(carpenter)/hjem/actions", () => ({
  saveMyDayEntriesAction: vi.fn().mockResolvedValue(undefined),
}));

const defaultProps = {
  status: "not_started" as const,
  savedEntries: [],
  locked: false,
  ownerName: "Micheal",
  myProjects: [
    { id: 1, name: "Villavej 12" },
    { id: 2, name: "Skolegade 4" },
  ],
  openExtraWorkCases: [{ id: 9, title: "Flyt døråbning", projectName: "Villavej 12" }],
  defaultEntry: null,
};

function renderCard(overrides: Partial<React.ComponentProps<typeof TallyCard>> = {}) {
  return render(
    <ToastProvider>
      <TallyCard {...defaultProps} {...overrides} />
    </ToastProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TallyCard", () => {
  it("starts empty with a picker prompt when nothing is saved and nothing scheduled", () => {
    renderCard();
    expect(screen.getByRole("button", { name: /Vælg projekt eller opgave/ })).toBeInTheDocument();
    expect(screen.getByText("0,0t")).toBeInTheDocument();
  });

  it("pre-fills the default scheduled entry when nothing is saved yet", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 8 } });
    expect(screen.getByText("Villavej 12")).toBeInTheDocument();
    expect(screen.getByText("8,0t")).toBeInTheDocument();
  });

  it("opens the picker and adds an item at 1t, hiding it from the picker afterwards", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    fireEvent.click(screen.getByText("Skolegade 4"));

    expect(screen.getAllByText("Skolegade 4")).toHaveLength(1);
    expect(screen.getByText("1,0t")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    expect(screen.queryByText("Skolegade 4", { selector: "button *" })).not.toBeInTheDocument();
  });

  it("adjusts hours with the steppers in 0.5t increments, floored at 0", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 1 } });
    const minus = screen.getByRole("button", { name: "Færre timer" });
    const plus = screen.getByRole("button", { name: "Flere timer" });

    fireEvent.click(plus);
    expect(screen.getByText("1,5t")).toBeInTheDocument();
    fireEvent.click(minus);
    fireEvent.click(minus);
    expect(screen.getByText("0,5t")).toBeInTheDocument();
    fireEvent.click(minus);
    expect(screen.getByText("0,0t")).toBeInTheDocument();
    expect(minus).toBeDisabled();
  });

  it("removes a row with the explicit remove control", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 4 } });
    expect(screen.getByText("Villavej 12")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fjern" }));
    expect(screen.queryByText("Villavej 12")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Vælg projekt eller opgave/ })).toBeInTheDocument();
  });

  it("disables Gem timer at zero total, enables it once something is added", () => {
    renderCard();
    expect(screen.getByRole("button", { name: "Gem timer for i dag" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    fireEvent.click(screen.getByText("Villavej 12"));
    expect(screen.getByRole("button", { name: "Gem timer for i dag" })).not.toBeDisabled();
  });

  it("saves the added items and shows the saved confirmation", async () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 4 } });
    fireEvent.click(screen.getByRole("button", { name: "Gem timer for i dag" }));

    await waitFor(() => expect(saveMyDayEntriesAction).toHaveBeenCalledWith([{ projectId: 1, hours: 4 }]));
    await waitFor(() => expect(screen.getByText(/Gemt: 4,0t i dag/)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Rediger timer" })).toBeInTheDocument();
  });

  it("pre-fills from savedEntries (not the schedule default) when something is already saved", () => {
    renderCard({
      status: "logged",
      savedEntries: [{ projectId: 2, extraWorkCaseId: null, name: "Skolegade 4", hours: 6 }],
      defaultEntry: { projectId: 1, hours: 8 },
    });
    expect(screen.getByText(/Gemt: 6,0t i dag/)).toBeInTheDocument();
  });

  it("reopens the editable card pre-filled with the saved values when Rediger timer is clicked", () => {
    renderCard({
      status: "logged",
      savedEntries: [{ projectId: 2, extraWorkCaseId: null, name: "Skolegade 4", hours: 6 }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Rediger timer" }));
    expect(screen.getByText("Skolegade 4")).toBeInTheDocument();
    expect(screen.getByText("6,0t")).toBeInTheDocument();
  });

  it("renders a locked, read-only view with no steppers or picker when locked", () => {
    renderCard({
      status: "logged",
      locked: true,
      savedEntries: [{ projectId: 1, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }],
    });
    expect(screen.getByText("Villavej 12")).toBeInTheDocument();
    expect(screen.getByText(/godkendt af chefen/)).toBeInTheDocument();
    expect(screen.getByText(/Micheal/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Flere timer" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rediger timer" })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- components/carpenter/tally-card.test.tsx`
Expected: FAIL — `./tally-card` doesn't exist yet.

- [ ] **Step 3: Write the implementation**

Create `components/carpenter/tally-card.tsx`:

```tsx
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { saveMyDayEntriesAction } from "@/app/(carpenter)/hjem/actions";

type SavedEntry = { projectId: number | null; extraWorkCaseId: number | null; name: string; hours: number };
type CatalogItem = { key: string; projectId: number | null; extraWorkCaseId: number | null; name: string; sub: string };
type Row = CatalogItem & { hours: number };

interface TallyCardProps {
  status: "logged" | "not_started" | "absent";
  savedEntries: SavedEntry[];
  locked: boolean;
  ownerName: string | null;
  myProjects: { id: number; name: string }[];
  openExtraWorkCases: { id: number; title: string; projectName: string }[];
  defaultEntry: { projectId: number; hours: number } | null;
}

// Hand-styled to match the mockup's own button language, same reasoning as
// components/carpenter/status-card.tsx documents for its own PRIMARY_BUTTON etc.
const PRIMARY_BUTTON =
  "bg-primary text-on-primary hover:opacity-90 rounded-lg h-14 font-label-md text-label-md flex items-center justify-center gap-2 transition-opacity shadow-sm disabled:opacity-50";

function keyOf(projectId: number | null, extraWorkCaseId: number | null): string {
  return extraWorkCaseId != null ? `extra:${extraWorkCaseId}` : `project:${projectId}`;
}

function formatHours(n: number): string {
  return `${n.toFixed(1).replace(".", ",")}t`;
}

function toRow(entry: SavedEntry): Row {
  return {
    key: keyOf(entry.projectId, entry.extraWorkCaseId),
    projectId: entry.projectId,
    extraWorkCaseId: entry.extraWorkCaseId,
    name: entry.name,
    sub: entry.extraWorkCaseId != null ? "Ekstraopgave" : "Projekt",
    hours: entry.hours,
  };
}

export function TallyCard({ status, savedEntries, locked, ownerName, myProjects, openExtraWorkCases, defaultEntry }: TallyCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const catalog: CatalogItem[] = [
    ...myProjects.map((p) => ({ key: keyOf(p.id, null), projectId: p.id, extraWorkCaseId: null, name: p.name, sub: "Projekt" })),
    ...openExtraWorkCases.map((c) => ({
      key: keyOf(null, c.id),
      projectId: null,
      extraWorkCaseId: c.id,
      name: c.title,
      sub: "Ekstraopgave",
    })),
  ];

  function startingRows(): Row[] {
    if (savedEntries.length > 0) return savedEntries.map(toRow);
    if (defaultEntry) {
      const project = myProjects.find((p) => p.id === defaultEntry.projectId);
      if (project) return [toRow({ projectId: project.id, extraWorkCaseId: null, name: project.name, hours: defaultEntry.hours })];
    }
    return [];
  }

  const [savedRows, setSavedRows] = useState<Row[]>(savedEntries.map(toRow));
  const [rows, setRows] = useState<Row[]>(startingRows);
  const [editing, setEditing] = useState(savedEntries.length === 0);
  const [pickerOpen, setPickerOpen] = useState(false);

  const availableCatalog = catalog.filter((c) => !rows.some((r) => r.key === c.key));
  const total = rows.reduce((sum, r) => sum + r.hours, 0);
  const canSave = total > 0;

  function addItem(item: CatalogItem) {
    setRows((prev) => [...prev, { ...item, hours: 1 }]);
    setPickerOpen(false);
  }

  function removeItem(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function adjust(key: string, delta: number) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, hours: Math.max(0, Math.round((r.hours + delta) * 10) / 10) } : r)));
  }

  function openForEdit() {
    setRows(savedRows.length > 0 ? savedRows.map((r) => ({ ...r })) : startingRows());
    setEditing(true);
  }

  function handleSave() {
    const items = rows
      .filter((r) => r.hours > 0)
      .map((r) => (r.extraWorkCaseId != null ? { extraWorkCaseId: r.extraWorkCaseId, hours: r.hours } : { projectId: r.projectId!, hours: r.hours }));

    startTransition(async () => {
      try {
        await saveMyDayEntriesAction(items);
        setSavedRows(rows.filter((r) => r.hours > 0));
        setEditing(false);
        showToast("Timer gemt");
        router.refresh();
      } catch {
        showToast("Kunne ikke gemme timer", "error");
      }
    });
  }

  if (locked) {
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-6 border border-surface-variant flex flex-col gap-3">
        <h2 className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wider uppercase">Timer i dag</h2>
        <div className="flex flex-col gap-2">
          {savedRows.map((r) => (
            <div key={r.key} className="flex items-center justify-between bg-surface-container-low rounded-lg px-3 py-2">
              <span className="font-body-md text-body-md text-on-surface font-medium">{r.name}</span>
              <span className="font-label-md text-label-md text-on-surface-variant font-semibold">{formatHours(r.hours)}</span>
            </div>
          ))}
        </div>
        <p className="font-label-md text-label-md text-on-surface-variant">
          Timerne er godkendt af chefen{ownerName ? ` (${ownerName})` : ""} — kontakt dem hvis der er brug for en rettelse.
        </p>
      </section>
    );
  }

  if (!editing) {
    return (
      <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-primary flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">check_circle</span>
          <div>
            <p className="font-body-md text-body-md text-on-surface font-bold">Gemt: {formatHours(total)} i dag</p>
            <p className="font-label-md text-label-md text-on-surface-variant">Timerne venter på godkendelse</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {savedRows.map((r) => (
            <span key={r.key} className="bg-surface-container-low rounded-full px-2.5 py-1 font-label-md text-label-md text-on-surface font-medium">
              {r.name} · {formatHours(r.hours)}
            </span>
          ))}
        </div>
        <button type="button" onClick={openForEdit} className="self-start font-label-md text-label-md text-primary font-bold underline">
          Rediger timer
        </button>
      </section>
    );
  }

  return (
    <section className="bg-surface-container-lowest rounded-xl shadow-md p-6 border-l-4 border-outline-variant flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-label-md text-label-md text-on-surface-variant font-bold tracking-wider uppercase">Timer i dag</h2>
        <span className="bg-primary text-on-primary font-label-md text-label-md font-bold rounded-full px-3 py-1">{formatHours(total)}</span>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-2 bg-surface-container-low rounded-lg px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-body-md text-body-md text-on-surface font-semibold truncate">{r.name}</p>
                <p className="font-label-md text-label-md text-on-surface-variant">{r.sub}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => adjust(r.key, -0.5)}
                  disabled={r.hours <= 0}
                  aria-label="Færre timer"
                  className="w-7 h-7 rounded-full border border-outline-variant text-on-surface-variant flex items-center justify-center font-bold disabled:opacity-40"
                >
                  −
                </button>
                <span className="min-w-[44px] text-center font-body-md text-body-md font-bold text-on-surface tabular-nums">{formatHours(r.hours)}</span>
                <button
                  type="button"
                  onClick={() => adjust(r.key, 0.5)}
                  aria-label="Flere timer"
                  className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(r.key)}
                  aria-label="Fjern"
                  className="w-5 h-5 rounded-full text-on-surface-variant flex items-center justify-center ml-0.5"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pickerOpen ? (
        <div className="border border-outline-variant rounded-lg overflow-hidden">
          {availableCatalog.length > 0 ? (
            availableCatalog.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => addItem(item)}
                className="w-full flex items-center justify-between gap-2 bg-surface-container-lowest border-b border-surface-variant last:border-b-0 px-3 py-3 text-left"
              >
                <span>
                  <span className="block font-body-md text-body-md text-on-surface font-semibold">{item.name}</span>
                  <span className="block font-label-md text-label-md text-on-surface-variant">{item.sub}</span>
                </span>
                <span className="material-symbols-outlined text-primary">add_circle</span>
              </button>
            ))
          ) : (
            <p className="p-3.5 font-label-md text-label-md text-on-surface-variant text-center">
              Alle dine projekter og opgaver er allerede tilføjet.
            </p>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            className="w-full bg-surface-container-low font-label-md text-label-md text-on-surface-variant font-bold py-2.5"
          >
            Luk
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="border border-dashed border-outline-variant rounded-lg py-3 font-label-md text-label-md text-on-surface-variant font-bold flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Vælg projekt eller opgave
        </button>
      )}

      <button type="button" disabled={!canSave || isPending} onClick={handleSave} className={PRIMARY_BUTTON}>
        Gem timer for i dag
      </button>
    </section>
  );
}
```

Note: `status` is accepted as a prop but not directly branched on in the JSX above — `savedEntries`/`locked` already fully determine which of the three views renders. It's kept in the props interface because `app/(carpenter)/hjem/page.tsx` (Task 9) has it available from `getMyDayStatus` and passing it through keeps the component's interface symmetric with the data it's built from, even though this component doesn't currently need to branch on `"absent"` specifically (the `not_started`/`absent` distinction only matters to the owner's dashboard, not to what the carpenter sees on their own device).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- components/carpenter/tally-card.test.tsx`
Expected: PASS (11 tests)

- [ ] **Step 5: Commit**

```bash
git add components/carpenter/tally-card.tsx components/carpenter/tally-card.test.tsx
git commit -m "Add TallyCard: picker-driven batch hour entry replacing the live timer"
```

---

## Task 8: `app/(carpenter)/hjem/actions.ts` — swap clock actions for `saveMyDayEntriesAction`

**Files:**
- Modify: `app/(carpenter)/hjem/actions.ts`

**Interfaces:**
- Consumes: `saveMyDayEntries` (Task 3), `copenhagenDateString` (from `@/lib/time`).
- Produces: `export async function saveMyDayEntriesAction(items: DayEntryInput[]): Promise<void>`

- [ ] **Step 1: Write the implementation**

No test file exists for `app/(carpenter)/hjem/actions.ts` today (it's a thin server-action wrapper, exercised indirectly through `tally-card.test.tsx`'s mock and through the DB-backed `saveMyDayEntries` tests in Task 3) — this task is implementation-only, verified by re-running Task 7's test suite in Step 2.

Replace the entire contents of `app/(carpenter)/hjem/actions.ts`:

```ts
"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/data/session";
import { saveMyDayEntries, type DayEntryInput } from "@/lib/data/time-entries";
import { copenhagenDateString } from "@/lib/time";

export async function saveMyDayEntriesAction(items: DayEntryInput[]): Promise<void> {
  const session = await requireSession();
  await saveMyDayEntries(session, copenhagenDateString(new Date()), items);
  revalidatePath("/hjem");
}
```

- [ ] **Step 2: Run tests to verify nothing broke**

Run: `npm run test -- components/carpenter/tally-card.test.tsx`
Expected: PASS (11 tests, unchanged — this task only changes the real implementation behind the already-mocked import)

Run: `npx tsc --noEmit`
Expected: `app/(carpenter)/hjem/page.tsx` will still error (still imports `clockInAction` etc. and `getMyStatus`/`StatusCard` — fixed in Task 9); `components/carpenter/status-card.tsx`/`.test.tsx` still error (fixed in Task 10).

- [ ] **Step 3: Commit**

```bash
git add "app/(carpenter)/hjem/actions.ts"
git commit -m "Replace clock in/out actions with saveMyDayEntriesAction"
```

---

## Task 9: `app/(carpenter)/hjem/page.tsx` — wire `getMyDayStatus` and `TallyCard`

**Files:**
- Modify: `app/(carpenter)/hjem/page.tsx`

**Interfaces:**
- Consumes: `getMyDayStatus` (Task 2), `resolveActiveProjectId`/`resolveDefaultDayEntry` (Task 6), `TallyCard` (Task 7), `getOwnerContact` (already imported), `listMyOpenExtraWorkCases` (already imported), `listMyProjects` (already imported).

- [ ] **Step 1: Update the implementation**

In `app/(carpenter)/hjem/page.tsx`, change the imports:

```ts
import { requireSession } from "@/lib/data/session";
import { getMyDayStatus } from "@/lib/data/time-entries";
import { listMyProjects, getProjectAssignees } from "@/lib/data/projects";
import { getMyWeekSchedule } from "@/lib/data/schedule";
import { getMyWeekHours } from "@/lib/data/users";
import { getWeeklyHoursTarget } from "@/lib/data/settings";
import { listTasks } from "@/lib/data/tasks";
import { listProjectMaterialRequests } from "@/lib/data/materials";
import { listMyOpenExtraWorkCases } from "@/lib/data/extra-work";
import { getUnreadSummary, getBroadcastMessages, getDirectMessages, getOwnerContact } from "@/lib/data/messages";
import { getCopenhagenWeekdayForecast } from "@/lib/weather";
import { getMondayOf } from "@/lib/calendar-week";
import { copenhagenDateString, formatCopenhagenDayLabel, copenhagenGreeting } from "@/lib/time";
import { resolveActiveProjectId, resolveDefaultDayEntry } from "@/lib/carpenter-home";
import { TallyCard } from "@/components/carpenter/tally-card";
import { TodayWorkCard } from "@/components/carpenter/today-work-card";
import { TodaysTasks } from "@/components/carpenter/todays-tasks";
import { GlanceStats } from "@/components/carpenter/glance-stats";
import { MaterialRequestPreview, MessagePreview } from "@/components/carpenter/activity-previews";
import { QuickActions } from "@/components/carpenter/quick-actions";
```

(only two lines changed from the original: `getMyStatus` → `getMyDayStatus` on the `time-entries` import, `resolveActiveProjectId` → `resolveActiveProjectId, resolveDefaultDayEntry` on the `carpenter-home` import, and `StatusCard` → `TallyCard` on the component import — everything else stays as-is.)

Change the `Promise.all` call (currently calling `getMyStatus(session)` first):

```ts
  const [status, myProjects, weekSchedule, weekHours, weeklyHoursTarget, unread, forecast, ownerContact, openExtraWorkCases] =
    await Promise.all([
      getMyDayStatus(session),
      listMyProjects(session),
      getMyWeekSchedule(session, weekStart),
      getMyWeekHours(session, weekStart),
      getWeeklyHoursTarget(session),
      getUnreadSummary(session),
      getCopenhagenWeekdayForecast(),
      getOwnerContact(session),
      listMyOpenExtraWorkCases(session),
    ]);
```

Change the active-project resolution (currently `resolveActiveProjectId(status.openEntry, todaySchedule)`):

```ts
  const activeProjectId = resolveActiveProjectId(todaySchedule, status.entries);
```

Change the `<StatusCard>` render to `<TallyCard>`:

```tsx
      <TallyCard
        status={status.status}
        savedEntries={status.entries}
        locked={status.locked}
        ownerName={ownerContact?.name ?? null}
        myProjects={myProjects}
        openExtraWorkCases={openExtraWorkCases}
        defaultEntry={resolveDefaultDayEntry(status.scheduledProjects)}
      />
```

Two more small knock-on changes in the same file: `status.totalWorkMinutesToday` (used nowhere else in this file besides the old `StatusCard` prop, per the grep in this plan's research — confirm with `grep -n "totalWorkMinutesToday" "app/(carpenter)/hjem/page.tsx"` before removing anything else) is renamed to `status.totalMinutesToday` per Task 2's return shape — search this file for any other reference to `status.totalWorkMinutesToday` and rename it to `status.totalMinutesToday` if found (expected: none remain once the `<TallyCard>` swap above is done, since the old prop was only ever passed to `StatusCard`).

- [ ] **Step 2: Run tests and typecheck**

Run: `npx tsc --noEmit`
Expected: no errors in this file. Remaining errors, if any, are confined to `components/carpenter/status-card.tsx`/`.test.tsx` (deleted in Task 10).

Run: `npm run test -- lib/carpenter-home.test.ts components/carpenter/tally-card.test.tsx`
Expected: PASS (unchanged from Tasks 6-7 — this task only rewires a server component, which has no direct test; it's covered by `lib/carpenter-home.test.ts` and `tally-card.test.tsx` plus manual verification below).

- [ ] **Step 3: Manually verify in the dev server**

Run: `npm run dev` (or use whatever port is already running per this session's earlier setup)

Log in as a seeded carpenter via the dev quick-login panel at `/login`, navigate to `/hjem`, and confirm: the Tælleplade card renders instead of the old timer card, adding/removing/adjusting items works, "Gem timer for i dag" saves and shows the confirmation, and "Rediger timer" reopens with the saved values.

- [ ] **Step 4: Commit**

```bash
git add "app/(carpenter)/hjem/page.tsx"
git commit -m "Wire TallyCard and getMyDayStatus into the carpenter home page"
```

---

## Task 10: Cleanup — delete the old clock-in/out code and StatusCard

**Files:**
- Modify: `lib/data/time-entries.ts` (remove `clockIn`, `startBreak`, `endBreak`, `clockOut`, `getOpenEntry`, `getMyStatus`, `deriveStatus`, `TeamMemberStatus` type)
- Modify: `lib/data/time-entries.test.ts` (remove the old `describe("deriveStatus", ...)` and `describe("clock in/out", ...)` blocks)
- Delete: `components/carpenter/status-card.tsx`
- Delete: `components/carpenter/status-card.test.tsx`

**Interfaces:**
- Consumes: nothing new — this is pure removal, safe once Tasks 1-9 have replaced every call site.

- [ ] **Step 1: Confirm nothing still references the code being removed**

Run:

```bash
grep -rn "getMyStatus\|clockIn\|startBreak\|endBreak\|clockOut\b\|TeamMemberStatus\b\|deriveStatus\b" --include="*.ts" --include="*.tsx" app components lib | grep -v node_modules
```

Expected output: only matches inside `lib/data/time-entries.ts` itself (the definitions about to be deleted) and `components/carpenter/status-card.tsx`/`.test.tsx` (about to be deleted). If anything else matches, stop and fix that call site first — it means an earlier task's rewiring was missed.

- [ ] **Step 2: Delete the old component and its test**

```bash
git rm components/carpenter/status-card.tsx components/carpenter/status-card.test.tsx
```

- [ ] **Step 3: Remove the old test blocks**

In `lib/data/time-entries.test.ts`:
- Remove the entire `describe("deriveStatus", ...)` block (the one testing the old 5-value derivation with `working`/`on_break`/`finished` — now superseded by `describe("deriveDailyLogStatus", ...)` from Task 1).
- Remove the entire `describe("clock in/out", ...)` block (superseded by `describe("saveMyDayEntries", ...)` from Task 3).
- Remove `deriveStatus`, `getMyStatus`, `clockIn`, `startBreak`, `endBreak`, `clockOut` from the top import block (the `TeamMemberStatus`-adjacent names — check the current import list and delete only these six identifiers, keeping `deriveDailyLogStatus`, `getMyDayStatus`, `saveMyDayEntries`, `getTodayTeamStatus`, `getProjectHours`, and everything else added or already present in Tasks 1-4).
- Remove the now-unused `carpenterSessionFor` helper's dependents check: it's still used by `saveMyDayEntries`'s test block from Task 3, so keep the helper function itself.

- [ ] **Step 4: Remove the dead code from `lib/data/time-entries.ts`**

Delete these five functions/exports in full: `deriveStatus` (lines ~16-41 originally, now immediately followed by `deriveDailyLogStatus` which stays), `getMyStatus`, `getOpenEntry`, `clockIn`, `startBreak`, `endBreak`, `clockOut`, and the `export type TeamMemberStatus = ...` line.

Run: `grep -n "^export function deriveStatus\|^export async function getMyStatus\|^async function getOpenEntry\|^export async function clockIn\|^export async function startBreak\|^export async function endBreak\|^export async function clockOut\|^export type TeamMemberStatus" lib/data/time-entries.ts` to find their exact current line numbers before deleting (task-authoring time line numbers will have drifted after Tasks 1-4's insertions), then remove each function's full body (opening line through its closing `}`).

- [ ] **Step 5: Run the full test suite and typecheck**

Run: `npx tsc --noEmit`
Expected: no errors anywhere.

Run: `npm run test`
Expected: all tests pass, including `lib/data/time-entries.test.ts`, `lib/carpenter-home.test.ts`, `components/carpenter/tally-card.test.tsx`, `components/dashboard/summary-cards.test.tsx`, `components/employees/employee-roster.test.tsx`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Remove the live clock-in/out flow: dead code, old StatusCard, and its tests"
```

---

## Post-plan verification

- [ ] Run `npm run dev`, log in as a carpenter, and walk the full flow end to end: land on `/hjem` with nothing saved → see the schedule-defaulted or empty Tælleplade → add an ekstraopgave via the picker → adjust hours → save → see the confirmation → click "Rediger timer" → add another item → save again → confirm no duplicate rows (check via the owner's Timer review table at `/timer` that the carpenter's day shows the expected number of rows with correct hours).
- [ ] Log in as the owner, confirm the dashboard's "Registreret timer i dag" count and the Medarbejdere roster's "Registreret i dag" count both reflect the carpenter's save from the step above.
- [ ] As the owner, approve that carpenter's entries for today via the Timer review table, then confirm (as the carpenter) that `/hjem` now shows the locked, read-only Tælleplade with the "godkendt af chefen" message and no edit affordance.
