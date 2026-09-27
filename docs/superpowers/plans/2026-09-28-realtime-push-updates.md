# App-Wide Instant Updates via Pusher Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the timer-based `LiveRefresh` polling with a Pusher push-triggered refresh mounted app-wide, so any mutation visible to more than one person reaches every other open tab within about a second, without the free-tier database-cost risk of polling.

**Architecture:** One shared public Pusher channel (`"app-updates"`) carries a single generic `"changed"` event with no payload. Every mutating server action that's visible to more than one user calls a shared `notifyChange()` helper after its existing `revalidatePath` calls. Every authenticated client subscribes once (mounted in both role layouts) and calls `router.refresh()` on receiving the event — which re-fetches through that user's own already-authorized session, so the event itself never needs to carry or scope any data.

**Tech Stack:** `pusher` (Node server SDK), `pusher-js` (browser client SDK), Next.js 15 Server Actions, Vitest.

**Spec:** `docs/superpowers/specs/2026-09-28-realtime-push-updates-design.md`

## Global Constraints

- Channel name is always the literal string `"app-updates"`; event name is always `"changed"`. Never introduce per-user or per-feature channels.
- The `"changed"` event carries no payload (`{}`) — never put data in it.
- `notifyChange()` must never throw and must never be `await`ed by its callers — a Pusher outage degrades to "not live right now," never to a broken mutation.
- Server-only Pusher env vars (`PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`) are already in `.env.local`, along with the client-safe `NEXT_PUBLIC_PUSHER_KEY` / `NEXT_PUBLIC_PUSHER_CLUSTER`. Do not print the secret value in any commit, log, or test.
- Self-scoped mutations (a user changing only their own read-state, password, phone, or profile; an owner resetting a carpenter's login credentials) do NOT call `notifyChange()` — see the spec's explicit exclusion list. Do not add it to `app/actions.ts`, either `markThreadReadAction`, `app/(owner)/medarbejdere/actions.ts`, `app/(owner)/indstillinger/actions.ts`'s `updateOwnProfileAction`/`updatePasswordAction`, or `app/(carpenter)/mine-indstillinger/actions.ts`.
- All user-facing copy stays Danish; these tasks touch no user-facing copy.

## Review Focus

- Missing/blank `NEXT_PUBLIC_PUSHER_KEY`/`CLUSTER` in the browser (e.g. forgotten in a production env) must not crash the page — the component should no-op with a console warning, not throw. (Task 2)
- A burst of near-simultaneous mutations (e.g. approving 5 time entries at once) must not cause a visible flurry of repeated `router.refresh()` calls on every other open tab — events arriving close together should coalesce into one refresh. (Task 2)
- `pusher.trigger` rejecting (Pusher API down, bad credentials, rate limit) must never surface as a broken mutation to the user who triggered it. (Task 1)
- A `"changed"` event that arrives while a tab is hidden must not be queued and replayed later — becoming visible again should trigger exactly one catch-up refresh, not one per missed event. (Task 2)
- The component must fully clean up its Pusher subscription/connection on unmount (no leaked listeners across route changes). (Task 2)

---

## Task 1: `lib/realtime.ts` — the publish helper

**Files:**
- Create: `lib/realtime.ts`
- Test: `lib/realtime.test.ts`
- Modify: `package.json` (add `pusher` dependency)

**Interfaces:**
- Produces: `notifyChange(): void` — every later task imports this from `@/lib/realtime` and calls it, unawaited, as the last line of a mutating action.

- [ ] **Step 1: Install the server SDK**

Run: `npm install pusher`

- [ ] **Step 2: Write the failing test**

Create `lib/realtime.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const trigger = vi.fn();
vi.mock("pusher", () => ({
  default: vi.fn().mockImplementation(() => ({ trigger })),
}));

import { notifyChange } from "./realtime";

describe("notifyChange", () => {
  beforeEach(() => {
    trigger.mockReset();
  });

  it("triggers the changed event on the app-updates channel", () => {
    trigger.mockResolvedValueOnce(undefined);
    notifyChange();
    expect(trigger).toHaveBeenCalledWith("app-updates", "changed", {});
  });

  it("does not throw when the trigger call rejects", () => {
    trigger.mockRejectedValueOnce(new Error("network down"));
    expect(() => notifyChange()).not.toThrow();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run lib/realtime.test.ts`
Expected: FAIL — `lib/realtime.ts` doesn't exist yet ("Cannot find module './realtime'").

- [ ] **Step 4: Write the implementation**

Create `lib/realtime.ts`:

```ts
import Pusher from "pusher";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER!,
  useTLS: true,
});

/** Fire-and-forget: tells every connected client to refresh. Never throws -
 *  a Pusher outage must not break the mutation that triggered it. */
export function notifyChange(): void {
  pusher.trigger("app-updates", "changed", {}).catch((err) => {
    console.error("Pusher notify failed", err);
  });
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx dotenv -e .env.local -- vitest run lib/realtime.test.ts`
Expected: PASS (2/2)

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json lib/realtime.ts lib/realtime.test.ts
git commit -m "Add notifyChange() Pusher publish helper"
```

---

## Task 2: `components/live-updates.tsx` — the subscribe-and-refresh client

**Files:**
- Create: `components/live-updates.tsx`
- Test: `components/live-updates.test.tsx`
- Modify: `package.json` (add `pusher-js` dependency)

**Interfaces:**
- Consumes: nothing from Task 1 (client and server sides are independent; connected only by the channel/event name string constants, which must match Task 1's `"app-updates"` / `"changed"` literals).
- Produces: `<LiveUpdates />` — a no-props client component. Task 3 mounts it in both role layouts.

- [ ] **Step 1: Install the client SDK**

Run: `npm install pusher-js`

- [ ] **Step 2: Write the failing test**

Create `components/live-updates.test.tsx`:

```tsx
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { LiveUpdates } from "./live-updates";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const bind = vi.fn();
const unbind = vi.fn();
const unsubscribe = vi.fn();
const disconnect = vi.fn();
const subscribe = vi.fn(() => ({ bind, unbind }));
const PusherMock = vi.fn().mockImplementation(() => ({ subscribe, unsubscribe, disconnect }));
vi.mock("pusher-js", () => ({ default: PusherMock }));

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

function emitChanged() {
  const call = bind.mock.calls.find(([event]) => event === "changed");
  if (!call) throw new Error("no 'changed' handler bound");
  call[1]();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_PUSHER_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_PUSHER_CLUSTER", "eu");
  setVisibility("visible");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("LiveUpdates", () => {
  it("does not refresh immediately on mount", () => {
    render(<LiveUpdates />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("calls router.refresh() once per changed event while visible, after the coalescing delay", () => {
    render(<LiveUpdates />);
    emitChanged();
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("coalesces a burst of events into a single refresh", () => {
    render(<LiveUpdates />);
    emitChanged();
    emitChanged();
    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("ignores a changed event received while the tab is hidden", () => {
    render(<LiveUpdates />);
    setVisibility("hidden");
    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes immediately when the tab becomes visible again, then resumes reacting live", () => {
    render(<LiveUpdates />);
    setVisibility("hidden");
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);

    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("unbinds, unsubscribes, and disconnects on unmount", () => {
    const { unmount } = render(<LiveUpdates />);
    unmount();
    expect(unbind).toHaveBeenCalledWith("changed", expect.any(Function));
    expect(unsubscribe).toHaveBeenCalledWith("app-updates");
    expect(disconnect).toHaveBeenCalled();
  });

  it("does nothing and does not throw when Pusher env vars are missing", () => {
    vi.stubEnv("NEXT_PUBLIC_PUSHER_KEY", "");
    expect(() => render(<LiveUpdates />)).not.toThrow();
    expect(PusherMock).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/live-updates.test.tsx`
Expected: FAIL — `components/live-updates.tsx` doesn't exist yet.

- [ ] **Step 4: Write the implementation**

Create `components/live-updates.tsx`:

```tsx
"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Pusher from "pusher-js";

const CHANNEL_NAME = "app-updates";
const EVENT_NAME = "changed";
const COALESCE_MS = 300;

/**
 * Subscribes to the shared Pusher channel and re-runs the current route's
 * server components (via router.refresh()) whenever anyone else's mutation
 * fires a "changed" event - replaces the old interval-based LiveRefresh.
 * Paused while the tab is hidden so a backgrounded tab doesn't do useless
 * work, and catches up with one immediate refresh the moment the tab
 * becomes visible again. Events arriving within COALESCE_MS of each other
 * collapse into a single refresh so a burst of mutations (e.g. approving
 * several time entries at once) doesn't cause a flurry of refreshes on
 * every other open tab.
 */
export function LiveUpdates() {
  const router = useRouter();
  const visibleRef = useRef(true);
  const coalesceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) {
      console.warn("LiveUpdates: NEXT_PUBLIC_PUSHER_KEY/CLUSTER not set - live updates disabled");
      return;
    }

    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(CHANNEL_NAME);

    function scheduleRefresh() {
      if (!visibleRef.current || coalesceTimer.current) return;
      coalesceTimer.current = setTimeout(() => {
        coalesceTimer.current = null;
        router.refresh();
      }, COALESCE_MS);
    }

    channel.bind(EVENT_NAME, scheduleRefresh);

    function handleVisibilityChange() {
      const wasHidden = !visibleRef.current;
      visibleRef.current = document.visibilityState === "visible";
      if (visibleRef.current && wasHidden) {
        router.refresh();
      }
    }

    visibleRef.current = document.visibilityState === "visible";
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (coalesceTimer.current) clearTimeout(coalesceTimer.current);
      channel.unbind(EVENT_NAME, scheduleRefresh);
      pusher.unsubscribe(CHANNEL_NAME);
      pusher.disconnect();
    };
  }, [router]);

  return null;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx dotenv -e .env.local -- vitest run components/live-updates.test.tsx`
Expected: PASS (7/7)

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json components/live-updates.tsx components/live-updates.test.tsx
git commit -m "Add LiveUpdates: Pusher-driven refresh replacing interval polling"
```

---

## Task 3: Wire `LiveUpdates` app-wide, remove `LiveRefresh`

**Files:**
- Modify: `app/(owner)/layout.tsx`
- Modify: `app/(carpenter)/layout.tsx`
- Modify: `app/(owner)/dashboard/page.tsx`
- Modify: `app/(carpenter)/hjem/page.tsx`
- Modify: `app/(owner)/projekter/[id]/overblik/page.tsx`
- Modify: `app/(carpenter)/mine-projekter/[id]/overblik/page.tsx`
- Delete: `components/dashboard/live-refresh.tsx`
- Delete: `components/dashboard/live-refresh.test.tsx`

**Interfaces:**
- Consumes: `LiveUpdates` from `@/components/live-updates` (Task 2).

- [ ] **Step 1: Mount `LiveUpdates` in the owner layout**

In `app/(owner)/layout.tsx`, add the import next to the other component imports:

```ts
import { LiveUpdates } from "@/components/live-updates";
```

and render it right after `<WelcomeDialog show={!welcome.hasSeenWelcome} />`:

```tsx
    <ToastProvider>
      <WelcomeDialog show={!welcome.hasSeenWelcome} />
      <LiveUpdates />
      <OwnerShell
```

- [ ] **Step 2: Mount `LiveUpdates` in the carpenter layout**

In `app/(carpenter)/layout.tsx`, add the same import and mount it the same way, right after `<WelcomeDialog show={!welcome.hasSeenWelcome} />` and before `<CarpenterShell`.

- [ ] **Step 3: Remove the per-page `LiveRefresh` usages**

In each of these 4 files, delete the `import { LiveRefresh } from "@/components/dashboard/live-refresh";` line and delete the `<LiveRefresh />` line from the JSX:

- `app/(owner)/dashboard/page.tsx`
- `app/(carpenter)/hjem/page.tsx`
- `app/(owner)/projekter/[id]/overblik/page.tsx`
- `app/(carpenter)/mine-projekter/[id]/overblik/page.tsx`

- [ ] **Step 4: Delete the old polling component and its test**

```bash
rm components/dashboard/live-refresh.tsx components/dashboard/live-refresh.test.tsx
```

- [ ] **Step 5: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors, and no leftover reference to `components/dashboard/live-refresh`

- [ ] **Step 6: Run the full test suite**

Run: `npm run test`
Expected: all tests pass (the deleted `live-refresh.test.tsx` is gone; `live-updates.test.tsx` from Task 2 covers the replacement)

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Mount LiveUpdates app-wide, remove the old interval-based LiveRefresh"
```

---

## Task 4: Owner — Kalender + Timer actions

**Files:**
- Modify: `app/(owner)/kalender/actions.ts`
- Modify: `app/(owner)/timer/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: Add `notifyChange()` to every mutation in `kalender/actions.ts`**

Add the import:

```ts
import { notifyChange } from "@/lib/realtime";
```

Add `notifyChange();` as the last statement (right after the existing `revalidatePath` call(s), before any `return`) in each of: `createScheduleEntryAction`, `moveScheduleEntryAction`, `deleteScheduleEntryAction`, `copyPreviousWeekAction`. For example:

```ts
export async function createScheduleEntryAction(data: ScheduleEntryInput) {
  const session = await requireOwnerSession();
  const entry = await createScheduleEntry(session, data);
  revalidatePath("/kalender");
  notifyChange();
  return enrich(session, entry);
}
```

Apply the same one-line addition (after `revalidatePath("/kalender");`, before the function's `return`/end) to `moveScheduleEntryAction`, `deleteScheduleEntryAction`, and `copyPreviousWeekAction`.

- [ ] **Step 2: Add `notifyChange()` to every mutation in `timer/actions.ts`**

Add the same import, then add `notifyChange();` after the `revalidatePath("/timer");` line in each of: `updateTimeEntryAction`, `createTimeEntryAction`, `deleteTimeEntryAction`, `approveTimeEntriesAction`.

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Run the tests that cover these actions' underlying data functions**

Run: `npx dotenv -e .env.local -- vitest run lib/data/schedule.test.ts lib/data/time-entries.test.ts components/calendar components/timer`
Expected: all pass (these exercise the `lib/data` functions and client components that call these actions via mocks — unaffected by the added call, but confirms nothing broke)

- [ ] **Step 5: Commit**

```bash
git add app/\(owner\)/kalender/actions.ts app/\(owner\)/timer/actions.ts
git commit -m "Publish live-update events from schedule and timer actions"
```

---

## Task 5: Owner — Projekter actions

**Files:**
- Modify: `app/(owner)/projekter/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: Add the import**

```ts
import { notifyChange } from "@/lib/realtime";
```

- [ ] **Step 2: Add `notifyChange()` after each action's `revalidatePath` call(s)**

For `createProjectAction`, `updateProjectAction`, `updateProjectStatusAction`, `createExtraWorkCaseAction`, `toggleExtraWorkCaseStatusAction`, `updateExtraWorkCaseAction`, `deleteExtraWorkCaseAction`: add `notifyChange();` right after the last `revalidatePath(...)` call in each function, before its `return`.

For `updateProjectTargetAction`, add it after the three `revalidatePath` calls:

```ts
  revalidatePath(`/projekter/${projectId}`);
  revalidatePath(`/mine-projekter/${projectId}`);
  revalidatePath("/hjem");
  notifyChange();
  return {};
```

For `deleteProjectAction`, the function ends with `redirect("/projekter")`, which throws internally to perform the redirect — anything after it never runs. Add `notifyChange()` **before** the redirect:

```ts
export async function deleteProjectAction(projectId: number): Promise<ProjectActionResult> {
  const session = await requireOwnerSession();
  try {
    await deleteProject(session, projectId);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Kunne ikke slette projekt" };
  }
  revalidatePath("/projekter");
  notifyChange();
  redirect("/projekter");
}
```

Do NOT add it to `getExtraWorkCaseHoursAction` — it's a read, not a mutation.

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Run the tests covering this area**

Run: `npx dotenv -e .env.local -- vitest run lib/data/projects.test.ts lib/data/extra-work.test.ts components/projects`
Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add app/\(owner\)/projekter/actions.ts
git commit -m "Publish live-update events from project and extra-work actions"
```

---

## Task 6: Owner — Materialer, Beskeder, Indstillinger actions

**Files:**
- Modify: `app/(owner)/materialer/actions.ts`
- Modify: `app/(owner)/beskeder/actions.ts`
- Modify: `app/(owner)/indstillinger/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: `materialer/actions.ts`**

Add the import, then add `notifyChange();` after the `revalidatePath` calls in all three: `decideMaterialRequestAction`, `markFulfilledAction`, `createMaterialRequestAction`.

- [ ] **Step 2: `beskeder/actions.ts`**

Add the import. Add `notifyChange();` to `sendMessageAction` only, after its two `revalidatePath` calls:

```ts
  revalidatePath("/beskeder");
  revalidatePath("/mine-beskeder");
  notifyChange();
}
```

Do **not** add it to `markThreadReadAction` (self-scoped, per Global Constraints).

- [ ] **Step 3: `indstillinger/actions.ts`**

Add the import. Add `notifyChange();` (after the existing `revalidatePath` call(s), before `return {};`) to: `updateCompanySettingsAction`, `updateWorkHoursAction`, `updateBonusRateAction`, `createExternalContactAction`, `deleteExternalContactAction`. Do **not** add it to `updateOwnProfileAction` or `updatePasswordAction` (self-scoped, per Global Constraints).

- [ ] **Step 4: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 5: Run the tests covering this area**

Run: `npx dotenv -e .env.local -- vitest run lib/data/materials.test.ts lib/data/settings.test.ts lib/data/external-contacts.test.ts lib/data/messages.test.ts components/messages`
Expected: all pass (`components/materials` and `components/settings` have no test files in this repo — `lib/data/materials.test.ts`/`settings.test.ts`/`external-contacts.test.ts` are the real coverage for those two actions files)

- [ ] **Step 6: Commit**

```bash
git add app/\(owner\)/materialer/actions.ts app/\(owner\)/beskeder/actions.ts app/\(owner\)/indstillinger/actions.ts
git commit -m "Publish live-update events from material, message, and settings actions"
```

---

## Task 7: Owner — Project sub-tab actions (Dokumenter, Noter, Opgaver, Kvalitetssikring)

**Files:**
- Modify: `app/(owner)/projekter/[id]/dokumenter/actions.ts`
- Modify: `app/(owner)/projekter/[id]/noter/actions.ts`
- Modify: `app/(owner)/projekter/[id]/opgaver/actions.ts`
- Modify: `app/(owner)/projekter/[id]/kvalitetssikring/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: `dokumenter/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `uploadDocumentAction`.

- [ ] **Step 2: `noter/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `addNoteAction`, before its `return`.

- [ ] **Step 3: `opgaver/actions.ts`**

Add the import and add `notifyChange();` after the `revalidatePath` call(s) in all three: `addTaskAction`, `cycleTaskStatusAction` (which has two `revalidatePath` calls — add it after both), `moveTaskAction`.

- [ ] **Step 4: `kvalitetssikring/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `uploadPhotoAction`.

- [ ] **Step 5: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 6: Run the tests covering this area**

Run: `npx dotenv -e .env.local -- vitest run lib/data/tasks.test.ts components/projects/note-list.test.tsx components/projects/task-list.test.tsx components/projects/document-list.test.tsx components/projects/photo-gallery.test.tsx`
Expected: all pass (there's no `lib/data/documents.test.ts` or `lib/data/photos.test.ts` in this repo — the component tests listed above are the actual coverage for those two)

- [ ] **Step 7: Commit**

```bash
git add app/\(owner\)/projekter/\[id\]/dokumenter/actions.ts app/\(owner\)/projekter/\[id\]/noter/actions.ts app/\(owner\)/projekter/\[id\]/opgaver/actions.ts app/\(owner\)/projekter/\[id\]/kvalitetssikring/actions.ts
git commit -m "Publish live-update events from project document/note/task/photo actions"
```

---

## Task 8: Carpenter — Hjem + Mine Beskeder actions

**Files:**
- Modify: `app/(carpenter)/hjem/actions.ts`
- Modify: `app/(carpenter)/mine-beskeder/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: `hjem/actions.ts`**

Add the import. `saveMyDayEntriesAction` has a loop of `revalidatePath` calls for touched project ids — add `notifyChange();` once, after the loop, before the function ends:

```ts
  for (const projectId of touchedProjectIds) {
    revalidatePath(`/projekter/${projectId}`);
    revalidatePath(`/mine-projekter/${projectId}`);
  }
  notifyChange();
}
```

- [ ] **Step 2: `mine-beskeder/actions.ts`**

Add the import. Add `notifyChange();` to `sendDirectMessageAction` only, after its two `revalidatePath` calls:

```ts
  revalidatePath("/mine-beskeder");
  revalidatePath("/beskeder");
  notifyChange();
}
```

Do **not** add it to `markThreadReadAction` (self-scoped, per Global Constraints).

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 4: Run the tests covering this area**

Run: `npx dotenv -e .env.local -- vitest run lib/data/time-entries.test.ts lib/data/messages.test.ts components/carpenter/tally-card.test.tsx components/messages/carpenter-messages-view.test.tsx`
Expected: all pass

- [ ] **Step 5: Commit**

```bash
git add app/\(carpenter\)/hjem/actions.ts app/\(carpenter\)/mine-beskeder/actions.ts
git commit -m "Publish live-update events from carpenter clock-in and messaging actions"
```

---

## Task 9: Carpenter — Mine Projekter sub-tab actions

**Files:**
- Modify: `app/(carpenter)/mine-projekter/[id]/dokumenter/actions.ts`
- Modify: `app/(carpenter)/mine-projekter/[id]/noter/actions.ts`
- Modify: `app/(carpenter)/mine-projekter/[id]/opgaver/actions.ts`
- Modify: `app/(carpenter)/mine-projekter/[id]/materialer/actions.ts`
- Modify: `app/(carpenter)/mine-projekter/[id]/kvalitetssikring/actions.ts`

**Interfaces:**
- Consumes: `notifyChange` from `@/lib/realtime` (Task 1).

- [ ] **Step 1: `dokumenter/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `uploadDocumentAction`.

- [ ] **Step 2: `noter/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `addNoteAction`, before its `return`.

- [ ] **Step 3: `opgaver/actions.ts`**

Add the import and add `notifyChange();` in `toggleTaskStatusAction`, after both of its `revalidatePath` calls.

- [ ] **Step 4: `materialer/actions.ts`**

Add the import and add `notifyChange();` in `requestMaterialAction`, after all three of its `revalidatePath` calls.

- [ ] **Step 5: `kvalitetssikring/actions.ts`**

Add the import and add `notifyChange();` after `revalidatePath(...)` in `uploadPhotoAction`.

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 7: Run the tests covering this area**

Run: `npx dotenv -e .env.local -- vitest run lib/data/materials.test.ts lib/data/tasks.test.ts components/carpenter/task-toggle-list.test.tsx`
Expected: all pass (the shared `NoteList`/`DocumentList`/`PhotoGallery` components these carpenter routes also use are already covered by Task 7's test run — there's no separate `my-material-request-form.test.tsx` in this repo)

- [ ] **Step 8: Commit**

```bash
git add app/\(carpenter\)/mine-projekter/\[id\]/dokumenter/actions.ts app/\(carpenter\)/mine-projekter/\[id\]/noter/actions.ts app/\(carpenter\)/mine-projekter/\[id\]/opgaver/actions.ts app/\(carpenter\)/mine-projekter/\[id\]/materialer/actions.ts app/\(carpenter\)/mine-projekter/\[id\]/kvalitetssikring/actions.ts
git commit -m "Publish live-update events from carpenter project sub-tab actions"
```

---

## Task 10: Full-suite verification

**Files:** none (verification only)

- [ ] **Step 1: Type-check the whole project**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 2: Run the full test suite**

Run: `npm run test`
Expected: all tests pass, no regressions anywhere in the suite

- [ ] **Step 3: Grep for any remaining reference to the deleted `LiveRefresh`**

Run: `grep -rn "LiveRefresh\|dashboard/live-refresh" app components --include="*.ts" --include="*.tsx"`
Expected: no output

- [ ] **Step 4: Confirm every intended action file got the call**

Run:
```bash
for f in $(find app -name "actions.ts" | grep -vE "app/actions\.ts|medarbejdere/actions\.ts|mine-indstillinger/actions\.ts"); do
  grep -q "notifyChange" "$f" || echo "MISSING notifyChange: $f"
done
```
Expected: no output (every actions.ts file outside the explicit exclusion list has at least one `notifyChange` call)

- [ ] **Step 5: Note the production deploy requirement**

No code change needed here — just confirm with the user before considering this plan fully done: the 6 Pusher env vars added to local `.env.local` this session also need adding to the production hosting platform's environment variables (e.g. Vercel project settings), or the deployed app will silently run with live updates disabled (per Task 2's missing-env-var guard) rather than erroring.
