# App-wide instant updates via Pusher

## Overview

Replaces the timer-based `LiveRefresh` polling (currently on 4 pages, 5s
interval) with a push-triggered refresh mounted app-wide, so every
authenticated page picks up changes made by anyone else without a manual
reload — instantly, not on a fixed cadence.

**Goal:** any mutation that's visible to more than one person (a schedule
change, a new message, a clocked-in day, a material request, a task/note/
photo/document, a project or extra-work change, a company-wide setting
that affects carpenters) reaches every other open tab within about a
second, replacing the current "refresh the page yourself" expectation.

**Why push instead of polling:** Neon's free-tier compute suspends after
~5 minutes idle and bills/limits by active time, not query count. Any
polling interval fast enough to feel live keeps the database continuously
awake for as long as anyone has the app open. Push means Neon is only
queried when a real mutation happens (as today) plus the resulting
refresh on each connected client — usage stays close to today's pattern
instead of becoming continuous.

**Non-goals:** granular/typed events (e.g. "task 42 completed" with a
payload) — every event is the same generic "something changed" signal,
and each client re-fetches through its own already-authorized session.
Presence indicators ("who's online"), typing indicators, and self-scoped
mutations that only the acting user could ever see (marking your own
notifications or the welcome dialog read, changing your own password/
phone/profile, an owner resetting a carpenter's login credentials) don't
publish an event — see the explicit exclusion list below.

## Channel model

One shared **public** Pusher channel, `"app-updates"`. No private/
presence channels, no `/pusher/auth` route. The event (`"changed"`)
carries no payload — it's purely a trigger. Every connected client reacts
identically: call `router.refresh()`. Because the resulting data fetch
goes through each user's own session-scoped `lib/data` functions (which
already enforce authorization per CLAUDE.md's session-first data layer),
broadcasting the trigger to everyone is safe — nobody receives data they
couldn't already load themselves, the push channel just tells them *when*
to ask.

This trades event granularity for simplicity: no per-user channel
management, no auth endpoint, no risk of a channel-scoping bug leaking
data. Given ~10 total users, the cost of "everyone re-fetches their own
page on every change anywhere" is negligible.

## Server side

**New file `lib/realtime.ts`:**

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

Deliberately not `await`ed by callers — it's called after the mutation
and its `revalidatePath` calls have already succeeded, so a slow or
failing Pusher call can't delay or break the action's own response.

**Call sites** — one `notifyChange()` call added at the end of each
action below, after its existing `revalidatePath` calls:

| File | Actions |
|---|---|
| `app/(owner)/kalender/actions.ts` | `createScheduleEntryAction`, `moveScheduleEntryAction`, `deleteScheduleEntryAction`, `copyPreviousWeekAction` |
| `app/(owner)/timer/actions.ts` | `updateTimeEntryAction`, `createTimeEntryAction`, `deleteTimeEntryAction`, `approveTimeEntriesAction` |
| `app/(owner)/projekter/actions.ts` | `createProjectAction`, `updateProjectAction`, `updateProjectStatusAction`, `updateProjectTargetAction`, `deleteProjectAction`, `createExtraWorkCaseAction`, `toggleExtraWorkCaseStatusAction`, `updateExtraWorkCaseAction`, `deleteExtraWorkCaseAction` |
| `app/(owner)/materialer/actions.ts` | `decideMaterialRequestAction`, `markFulfilledAction`, `createMaterialRequestAction` |
| `app/(owner)/beskeder/actions.ts` | `sendMessageAction` |
| `app/(owner)/indstillinger/actions.ts` | `updateCompanySettingsAction`, `updateWorkHoursAction`, `updateBonusRateAction`, `createExternalContactAction`, `deleteExternalContactAction` |
| `app/(owner)/projekter/[id]/dokumenter/actions.ts` | `uploadDocumentAction` |
| `app/(owner)/projekter/[id]/noter/actions.ts` | `addNoteAction` |
| `app/(owner)/projekter/[id]/opgaver/actions.ts` | `addTaskAction`, `cycleTaskStatusAction`, `moveTaskAction` |
| `app/(owner)/projekter/[id]/kvalitetssikring/actions.ts` | `uploadPhotoAction` |
| `app/(carpenter)/hjem/actions.ts` | `saveMyDayEntriesAction` |
| `app/(carpenter)/mine-beskeder/actions.ts` | `sendDirectMessageAction` |
| `app/(carpenter)/mine-projekter/[id]/dokumenter/actions.ts` | `uploadDocumentAction` |
| `app/(carpenter)/mine-projekter/[id]/noter/actions.ts` | `addNoteAction` |
| `app/(carpenter)/mine-projekter/[id]/opgaver/actions.ts` | `toggleTaskStatusAction` |
| `app/(carpenter)/mine-projekter/[id]/materialer/actions.ts` | `requestMaterialAction` |
| `app/(carpenter)/mine-projekter/[id]/kvalitetssikring/actions.ts` | `uploadPhotoAction` |

**Explicitly excluded** (self-scoped, no other user could see the
change): `app/actions.ts` (`markNotificationsReadAction`,
`markWelcomeSeenAction`, `signOutAction`), both `markThreadReadAction`s,
`app/(owner)/medarbejdere/actions.ts` (all three — a credentials change
isn't something the affected carpenter needs pushed to their *own* open
tab), `app/(owner)/indstillinger/actions.ts`'s `updateOwnProfileAction`/
`updatePasswordAction`, `app/(carpenter)/mine-indstillinger/actions.ts`
(both actions).

## Client side

Rename `components/dashboard/live-refresh.tsx` →
`components/live-updates.tsx` (it's no longer dashboard-specific). Replace
the `setInterval` with a `pusher-js` subscription to `"app-updates"`,
calling `router.refresh()` on the `"changed"` event. Keep the existing
tab-visibility behavior: while hidden, don't act on incoming events;
on becoming visible again, refresh immediately (covers changes missed
while away) then resume reacting live.

**Mount points:** remove the 4 per-page `<LiveRefresh />` usages
(`dashboard`, owner `projekter/[id]/overblik`, carpenter `hjem`, carpenter
`mine-projekter/[id]/overblik`) and mount `<LiveUpdates />` once each in
`app/(owner)/layout.tsx` and `app/(carpenter)/layout.tsx` instead, next to
`WelcomeDialog` — so every page gets it, not just the 4 that opted in.

The `"Opdateres live"` badge (`components/ui/live-badge.tsx`, used by
`LiveActivity` and `TimeTargetCard`) stays as-is — it becomes more
accurate under push than it was under polling.

## Config

New env vars in `.env.local` (git-ignored, same as `DATABASE_URL`):

- `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` — server-only
- `NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER` — client needs these
  to subscribe (Pusher's client key is not secret; the app secret never
  reaches the browser)

New dependencies: `pusher` (server SDK), `pusher-js` (client SDK).

## Error handling

- Server: `notifyChange()` never throws (see above) — a Pusher outage
  degrades to "no live updates until the next manual reload," never to a
  broken mutation.
- Client: if the Pusher connection drops, `pusher-js` reconnects
  automatically; no custom retry logic needed. No error is surfaced to
  the user for a dropped realtime connection — it's a silent degrade to
  "not live right now," not a failure state worth interrupting anyone for.

## Testing

- `lib/realtime.ts`: unit test that `notifyChange()` calls
  `pusher.trigger` with the right channel/event and swallows a rejected
  trigger without throwing (mock the `pusher` package).
- `components/live-updates.tsx`: adapt the existing
  `live-refresh.test.tsx` coverage (visibility pause/catch-up) to a mocked
  `pusher-js` client instead of fake timers — same behaviors, different
  trigger source.
- Do **not** attempt to test the ~20 individual action call sites'
  `notifyChange()` calls with real Pusher — mock `lib/realtime.ts` in any
  test that already covers those actions, and assert it was called
  (consistent with how `revalidatePath` itself isn't deeply tested per
  action today).
