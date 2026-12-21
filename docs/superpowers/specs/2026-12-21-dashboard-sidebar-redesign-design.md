# Owner sidebar & Dashboard: smoother, more "software" feel

## Intent and why

The owner asked for a redesign of the owner sidebar and `/dashboard` so the
app "feels super smooth and like a software." The direction was worked out
as a Claude artifact mockup (https://claude.ai/artifact/JC5prMH7cuDHewdC3Wpvvu,
slug `8b378320-3f51-4624-ad79-2ea5994baed2`), iterated three times against
owner feedback (an oversized pulsing unread-dot halo, the placeholder "N&H"
mark swapped for the real logo, a horizontal scrollbar on the collapsed
rail), and approved with "build this exactly as in the artifact." This
document is the bridge from that static HTML/CSS/JS mockup to the real
Next.js component tree: what ports 1:1, and the handful of places the port
has to adapt to constraints the standalone mockup didn't have (real test
contracts, a real `/logo.svg` asset, shared primitives used by other pages).

## Goals

- Sidebar: collapsible icon-rail (expanded ⇄ icon-only), a sliding
  active-indicator pill, section-grouped nav (Overblik / Arbejde / Team),
  tooltips on hover when collapsed, a user-identity strip above
  Indstillinger/Log ud.
- Top bar: sticky glass blur that picks up a shadow on scroll; the existing
  search trigger and notification bell restyled to match, not replaced.
- Dashboard: icon-badged summary tiles with an accent edge and hover lift,
  a timeline-style live-activity feed, progress bars that animate in on
  the Aktive projekter list, count-up hero numbers, a staggered entrance
  instead of everything popping in flat.
- Existing mobile overlay sidebar (off-canvas + backdrop) keeps working
  exactly as it does today.
- Visually and interaction-wise faithful to the approved artifact.

## Non-goals

- `components/carpenter-sidebar.tsx`, `carpenter-top-bar.tsx`, or any
  `(carpenter)` route — the artifact only covered the owner side; nobody
  reviewed a carpenter-side mockup.
- Any `lib/data/*` function, server action, authorization check, or data
  shape — this is presentation only. Every component keeps its existing
  props exactly.
- Kalender's grid, Projekter's list/detail chrome, Medarbejdere — out of
  scope even though some of them share `components/ui/card.tsx` (see
  Constraints). A separate effort
  (`2026-12-21-kalender-smoothness-design.md`) already explicitly excludes
  Kalender's visual redesign; this doc keeps the same discipline for the
  other owner pages.
- No new npm dependency (no animation library) — CSS transitions plus the
  same small amount of vanilla interactivity the artifact used, translated
  to idiomatic React.

## Anti-goals

- Breaking any existing test in `sidebar.test.tsx`,
  `summary-cards.test.tsx`, `live-activity.test.tsx`, or
  `material-deliveries.test.tsx` — all keep passing unmodified; new
  behavior gets new tests alongside them.
- Changing the visual baseline of any page that isn't Dashboard, by way of
  a shared primitive. `Card` and `LiveBadge` are both used outside
  Dashboard (`capacity-panel.tsx`, `activity-log.tsx`, `project-card.tsx`,
  `employee-card.tsx`, `time-target-card.tsx`) — their *default* look
  stays pixel-identical.
- Inventing data the app doesn't have. `summary-cards.tsx` already has a
  comment explaining why it has no sparkline (no historical snapshot to
  draw one from) — that reasoning still holds; nothing here fabricates a
  trend line or a number the data layer doesn't provide.

## Constraints (confirmed by reading the code)

- `sidebar.test.tsx` renders `<Sidebar>` directly (not through
  `OwnerShell`) and asserts on real structure: a single `getByRole("navigation")`
  landmark carrying the mobile `-translate-x-full`/`translate-x-0` classes
  straight off the `open` prop, a `getByAltText("Normann & Hansen")` image
  (not an inline SVG), a conditionally-rendered `[aria-hidden="true"]`
  backdrop tied to `open`, and `getByLabelText("Luk menu")`. The redesign
  keeps the root element a single `<nav>` (today's inner "links list" wrapper
  becomes a plain `<div>`, not a second nested `<nav>`), keeps `<img
  src="/logo.svg" alt="Normann & Hansen">` as the logo element, and keeps the
  mobile `open`/`onClose` contract byte-for-byte. Desktop collapse is new,
  additive state that doesn't touch any of that.
- The real `/logo.svg` (`public/logo.svg`) is a single combined
  icon+wordmark image, unlike the artifact's two hand-split inline SVGs
  (that split only existed because the claude.ai artifact sandbox can't
  load `/logo.svg` as a remote image). In the real app the icon crops out
  of the same `<img>` via a fixed-height, `overflow-hidden` container whose
  *width* animates between the icon's width and the full logo's width —
  one real asset, no duplicated path data, `getByAltText` keeps working.
- `OwnerShell` already owns `menuOpen` (mobile). Desktop `collapsed` is new
  state that has to live at the same level, since `TopAppBar` and `<main>`
  both need to know the sidebar's current width to offset their
  `margin-left`.
- The app already uses `w-64` (256px) / `ml-64` for the sidebar width
  convention (`sidebar.tsx`, `owner-shell.tsx`, `top-app-bar.tsx`); the
  artifact used 272px for no reason other than it being a round mockup
  number. Expanded width stays 256px (`w-64`); collapsed stays 80px
  (`w-20`), which already matches Tailwind's scale — no arbitrary values
  needed for either.
- `SearchModal` and `NotificationBell` each own their trigger button *and*
  their panel/modal internally; `TopAppBar` just renders them. The redesign
  restyles `SearchModal`'s existing trigger button in place (icon + "Søg…"
  + a ⌘K chip) and leaves its open/close/keyboard logic untouched;
  `NotificationBell` keeps rendering as-is (it already has its own
  unread-count badge). Nothing in the top bar gets a second, redundant,
  non-functional search button the way the static mockup had one.
- `app/globals.css` has no `@keyframes` today — the handful this needs
  (a rise-in entrance, a pulse for the unread dot and the live badge, a
  progress-bar grow) are new, additive, and scoped by class name so they
  can't collide with anything existing.
- `active-projects-list.tsx` is a server component today (no `"use
  client"`). Its progress-bar "animate from 0 on mount" effect doesn't need
  JS at all: a CSS `@keyframes` driven by a `style={{ "--pct":
  "${p.progressPct}%" }}` custom property keeps it a server component.
- The hero's count-up numbers do need a moment of client interactivity
  that a plain server component can't do. That's the one new small file:
  a `"use client"` `<CountUp>` wrapping just those two numbers, not the
  whole `DailyBriefing`.

## Approaches considered

This is a visual/interaction port of an already-approved mockup, not a
design decision the owner needs to pick between — the one real fork is
*how* to port it, which is mine to call:

1. **Literal DOM port** — carry the artifact's vanilla HTML/CSS/`<script>`
   into the React tree nearly unchanged (e.g. a client component that
   measures the DOM with `document.querySelector` the way the mockup did).
   Fastest to write, but it breaks `sidebar.test.tsx`'s structural
   assertions, re-fights React for DOM ownership, and throws away the
   mockup's only reason to use raw DOM calls (it had no framework).
2. **New components, old ones deleted** — write fresh
   `Sidebar`/`TopAppBar`/dashboard components and drop the old ones along
   with their tests. Loses real regression coverage for no benefit, and
   touches call sites (`owner-shell.tsx`, `app/(owner)/dashboard/page.tsx`)
   that don't need to change.
3. **Faithful re-implementation inside the existing component contracts**
   (chosen) — same files, same props, same tests where the test asserts
   behavior rather than markup; new markup/CSS/small bits of local state to
   get the artifact's look and motion. Pill position and the hero
   count-up become `useRef`/`useLayoutEffect` instead of
   `document.querySelector`; everything else is styling.

## Decided design

### `components/sidebar.tsx`

- Root stays `<nav>` (single landmark); the scrollable nav-items region
  becomes a `<div>` (was going to be a second `<nav>` in the mockup — not
  here, see Constraints).
- New local state: `collapsed` is a prop from `OwnerShell` (not
  self-owned), alongside the existing `open`/`onClose` for mobile.
  `hasUnreadMessages` keeps its existing meaning and the exact
  `aria-label="Ulæste beskeder"` dot; add `display:none` under a
  `collapsed` class so it can't overflow the icon rail the way it did in
  the artifact's first pass (that was the second owner-reported bug;
  carry the fix, not the bug).
- Logo: `<img src="/logo.svg" alt="Normann & Hansen">` inside a fixed-height
  `overflow-hidden` wrapper; wrapper width is a CSS variable that
  transitions between the icon-only width and the full-logo width under
  `collapsed`.
- Nav items grouped under three small uppercase labels (Overblik / Arbejde
  / Team) that fade out under `collapsed`, matching the artifact.
- Active-indicator pill: an absolutely-positioned sibling inside the
  nav-items `<div>`, moved with `transform: translateY()` sized to the
  active item's `getBoundingClientRect()`, recomputed via a `ref` callback
  and on `pathname` change and on `collapsed` change (after its transition
  ends) — same geometry idea as the mockup, done with React refs instead
  of `document.querySelector`.
- Tooltips on hover, shown only while `collapsed` — plain CSS, as in the
  mockup.
- User-identity strip (avatar initial, name, role) above the existing
  Indstillinger/Log ud footer links; `Log ud` keeps its exact
  `<form action={signOutAction}><button type="submit">` structure.
- Mobile off-canvas/backdrop: untouched — same `open`/`onClose` props,
  same classes, same conditionally-rendered backdrop.

### `components/owner-shell.tsx`

- Adds `collapsed` state next to `menuOpen`; persists it to
  `localStorage` (view convenience, read on mount inside a `useEffect`
  guarded for SSR, written on change) under its own key.
- Passes `collapsed`/`onToggleCollapse` to `Sidebar`, and the resulting
  width down to `TopAppBar` and the `<main>` wrapper so their
  `margin-left` tracks the rail width (`lg:ml-64` ⇄ `lg:ml-20`, same
  transition timing as the sidebar's own width transition).

### `components/top-app-bar.tsx`

- Sticky, `backdrop-blur` background; a scroll listener toggles a
  box-shadow/border once `scrollY > 0` (mirrors the mockup's
  `#topbar.scrolled`).
- `margin-left`/width now follow the shell's collapsed state (see above).
  Otherwise unchanged: still renders `<SearchModal>` and
  `<NotificationBell>` as today.

### `components/search-modal.tsx`

- Restyle only the existing trigger `<button>` (icon, "Søg…" placeholder
  text, a small `⌘K` chip) to match the artifact's top-bar search
  affordance. The modal, keyboard shortcut handling, and result list are
  untouched.

### `components/ui/live-badge.tsx`

- Add an optional `pulse?: boolean` prop (default `false`, so
  `time-target-card.tsx`'s existing usage is pixel-identical); when true,
  adds the small pulsing-ring animation around the dot. Dashboard's
  `live-activity.tsx` passes `pulse` and keeps the real copy ("Opdateres
  live" — the artifact's "LIVE" was just a fast placeholder, not a copy
  change to make).

### Dashboard components (`components/dashboard/*.tsx`)

- `daily-briefing.tsx`: adds a faint decorative concentric-circle pattern
  (inline SVG, matching the mockup) and swaps the two stat numbers for the
  new `<CountUp value={n} />` client component; everything else
  (copy, props, layout) is unchanged.
- `summary-cards.tsx`: each tile gets a left accent bar (color per card,
  as in the mockup) and a small icon badge; hover lift via `className`
  passed to the shared `Card`, not a change to `Card` itself (see
  Constraints/Anti-goals). Text content and the four labels are untouched
  (tested).
- `live-activity.tsx`: switches the flat list to a connected-dot timeline
  (a thin vertical line + a dot per row); the `expanded`/`Se mere`/`Se
  mindre` logic, item counts (6 then +5), and empty state are untouched
  (tested).
- `active-projects-list.tsx`: progress bar fill becomes a CSS
  `@keyframes` grow-in driven by a `--pct` custom property per row (see
  Constraints) instead of a static width — stays a server component.
- `weather-forecast.tsx`, `material-deliveries.tsx`: icon and spacing
  polish only, matching the mockup; no prop or copy changes (tested
  strings like "Ingen godkendte anmodninger afventer levering." stay
  exact).
- `quick-actions.tsx`: adds an icon per existing chip button and the
  shared hover-lift treatment; the non-interactive "Ny opgave" placeholder
  (already commented as intentionally inert) stays inert.

### `app/globals.css`

- Add the small set of shared `@keyframes` the above need (a rise-in
  entrance, the unread-dot/live-badge pulse, the progress-bar grow) and
  the couple of utility classes that use them. No changes to existing
  rules, no Tailwind config/token changes — every color/spacing/type
  token this uses already exists in `tailwind.config.ts`.

## What's left to the builder

- Exact stagger delays/timing constants for the dashboard's entrance
  animation and the pill's spring easing — anything close to the
  artifact's feel (≈250–500ms, `cubic-bezier` easing) is fine, no need to
  check back.
- Whether `collapsed` persistence uses a bare `localStorage` call or a
  tiny custom hook — small either way, builder's call.
- New test coverage for `collapsed`/tooltip/pill behavior in
  `sidebar.test.tsx`, and for `<CountUp>` — cover the observable behavior
  (collapsed hides labels, shows tooltip on hover, unread dot hidden while
  collapsed; count-up ends on the given value) rather than animation
  internals.
