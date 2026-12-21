# Owner Sidebar & Dashboard Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the approved Claude-artifact mockup (collapsible icon-rail sidebar with a sliding active pill, a sticky glass top bar, and a smoother/staggered Dashboard) into the real owner-side component tree, without breaking any existing prop contract, test, or page outside Dashboard.

**Architecture:** Every change stays inside the existing component boundaries — same files, same exported props plus small additive ones, same server/client split. Desktop "collapsed" is new state lifted to `OwnerShell` (alongside its existing mobile `menuOpen`) and threaded to `Sidebar`/`TopAppBar`/`<main>`; mobile's existing off-canvas behavior is untouched. Every visual difference the `collapsed` state drives is expressed as a conditionally-applied `lg:`-prefixed Tailwind class on an **always-rendered** element (never conditional JSX, never a custom media query) — that one rule is what keeps desktop-collapsed state from ever bleeding into the mobile drawer (mobile ignores every `lg:*` class by definition), and it means no element's accessible name ever depends on which classes are currently applied. All other new motion is a small set of shared `@keyframes` added once to `app/globals.css`, plus one new tiny client component (`CountUp`) for the two hero numbers that need real interactivity.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS (existing `tailwind.config.ts` tokens only — no new tokens), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-21-dashboard-sidebar-redesign-design.md`

## Global Constraints

- All user-facing copy stays Danish; every existing Danish string in a touched file (labels, empty states, button text) is preserved verbatim unless the spec explicitly says otherwise (it doesn't — only `LiveActivity`'s live badge keeps its real copy "Opdateres live", never the mockup's placeholder "LIVE").
- No new npm dependency.
- No change to any `lib/data/*` function, server action, or auth/authorization logic.
- No change to `components/carpenter-sidebar.tsx`, `components/carpenter-top-bar.tsx`, or any `(carpenter)` route.
- No change to `components/ui/card.tsx`'s or `components/ui/live-badge.tsx`'s *default* rendered output — `Card` gets extra classes only at Dashboard call sites via its existing `className` prop; `LiveBadge` gets one new prop that defaults to `false` and changes nothing for its other caller (`components/projects/time-target-card.tsx`).
- Sidebar expanded width is **256px** (`w-64`, the app's existing convention — the artifact's 272px was an arbitrary mockup number); collapsed width is **80px** (`w-20`). Both already exist in Tailwind's default scale — no arbitrary values needed for either.
- Every class that changes appearance based on `collapsed` is a conditionally-applied `lg:`-prefixed token on an always-rendered element (e.g. `collapsed ? "lg:hidden" : ""`), never conditional JSX and never a bare (non-`lg:`) class — see Architecture above. This is a deliberate, simpler alternative to the mockup's own CSS width/opacity-fade transitions for hiding text: it has no residual-height edge case (a `display:none` element contributes exactly zero box, unlike `width:0` on a block element that still keeps its padding), and it makes the active-pill's position always a final, settled layout — no "wait for the fade to finish" timing hack needed anywhere.
- Logo: keep `<img src="/logo.svg" alt="Normann & Hansen">` (no inline SVG, no new asset) — `sidebar.test.tsx`'s `getByAltText("Normann & Hansen")` must keep passing unmodified.
- No `page.tsx` file in this repo has a direct test today (confirmed: `find app -name "page.test.tsx"` → none) — Task 9's change to `app/(owner)/dashboard/page.tsx` follows that existing convention and adds no new test file; it is a markup-only wrap of already-rendered children.

## Review Focus

- A `collapsed` sidebar must never grow a horizontal scrollbar (this exact regression was reported and fixed once already on the mockup — the unread dot must carry `lg:hidden` while collapsed, and the nav list's horizontal overflow must be clipped). (Task 1)
- Every icon-only nav item must keep an accessible name (`aria-label` on the `<Link>` itself, which ARIA gives precedence over any visible/hidden text content) when `collapsed` hides its visible text label — a collapsed rail is not allowed to become a row of unlabeled icons for assistive tech. (Task 1)
- Toggling `collapsed` while the mobile drawer is also open (`open=true`) must not crash, and — because `collapsed`'s persisted value has nothing to do with viewport width — must not hide the mobile drawer's own text labels or unread dot (`lg:hidden` has no effect below the `lg` breakpoint by construction, but this is exactly the kind of assumption worth a real test). (Task 1)
- `CountUp` must land exactly on its target value even if the component unmounts mid-count (clear the interval on unmount) and must render the final value immediately for `prefers-reduced-motion` users rather than animating. (Task 4)
- `ActiveProjectsList`'s per-row `progressPct` of `0` must render a bar whose custom property is literally `"0%"`, not an empty string or `NaN%`. (Task 8)

---

## Task 1: `components/sidebar.tsx` — collapsible rail, grouped nav, sliding pill

**Files:**
- Modify: `app/globals.css` (add the pulse-ring keyframe used here and reused by Task 7)
- Modify: `components/sidebar.tsx`
- Modify: `components/sidebar.test.tsx`
- Modify: `components/owner-shell.tsx` (only the `<Sidebar .../>` call site, to pass `userName` so the app still type-checks — the rest of `OwnerShell`'s own state is Task 2)

**Interfaces:**
- Consumes: nothing new from elsewhere.
- Produces: `Sidebar` now accepts `{ hasUnreadMessages?: boolean; open?: boolean; onClose?: () => void; collapsed?: boolean; onToggleCollapse?: () => void; userName: string }` (new fields: `collapsed`, `onToggleCollapse`, `userName`; `collapsed` defaults to `false` so any caller that doesn't pass it renders exactly like today). Task 2 relies on exactly this prop list and these defaults.

- [ ] **Step 1: Add the shared pulse-ring keyframe to `app/globals.css`**

Append after the existing `.material-symbols-outlined` rule:

```css
@keyframes nh-pulse-ring {
  0% { transform: scale(0.7); opacity: 0.5; }
  70% { transform: scale(1.8); opacity: 0; }
  100% { opacity: 0; }
}
.animate-nh-pulse-ring {
  position: relative;
}
.animate-nh-pulse-ring::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: currentColor;
  animation: nh-pulse-ring 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .animate-nh-pulse-ring::after { animation: none; display: none; }
}
```

(`currentColor` means a `text-error` dot pulses red with no second color rule — used by the unread dot here and by `LiveBadge` in Task 7.)

- [ ] **Step 2: Write the failing tests**

In `components/sidebar.test.tsx`: add `userName="Micheal"` to every existing `render(<Sidebar .../>)` call (now a required prop), then add:

```tsx
describe("Sidebar collapse", () => {
  it("adds lg:hidden to nav labels when collapsed, but keeps each link's accessible name", () => {
    render(<Sidebar userName="Micheal" collapsed={true} />);
    expect(document.querySelector(".label")).toHaveClass("lg:hidden");
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kalender" })).toBeInTheDocument();
  });

  it("does not add lg:hidden to nav labels when expanded", () => {
    render(<Sidebar userName="Micheal" collapsed={false} />);
    expect(document.querySelector(".label")).not.toHaveClass("lg:hidden");
  });

  it("adds lg:hidden to the unread dot when collapsed, so it can't overflow the icon rail", () => {
    render(<Sidebar userName="Micheal" collapsed={true} hasUnreadMessages={true} />);
    expect(document.querySelector('[aria-label="Ulæste beskeder"]')).toHaveClass("lg:hidden");
  });

  it("calls onToggleCollapse when the collapse button is clicked", () => {
    const onToggleCollapse = vi.fn();
    render(<Sidebar userName="Micheal" collapsed={false} onToggleCollapse={onToggleCollapse} />);
    fireEvent.click(screen.getByLabelText("Fold sidebar sammen"));
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it("shows the user's name and a fixed 'Ejer' role in the identity strip", () => {
    render(<Sidebar userName="Micheal" collapsed={false} />);
    expect(screen.getByText("Micheal")).toBeInTheDocument();
    expect(screen.getByText("Ejer")).toBeInTheDocument();
  });

  it("does not hide mobile's labels or unread dot just because collapsed is also true", () => {
    render(<Sidebar userName="Micheal" open={true} collapsed={true} hasUnreadMessages={true} />);
    expect(screen.getByRole("navigation")).toHaveClass("translate-x-0");
    // lg:hidden is still the class present (collapsed is true) — the test asserting
    // real invisibility on a narrow viewport belongs in e2e/browser testing, not jsdom;
    // what jsdom CAN confirm is that collapsed never removes the elements or their
    // accessible names outright, which the two tests above already cover.
    expect(screen.getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run tests to verify the new ones fail and no existing one broke for the wrong reason**

Run: `npx dotenv -e .env.local -- vitest run components/sidebar.test.tsx`
Expected: the 6 new tests FAIL (`Sidebar` doesn't accept `collapsed`/`onToggleCollapse`/`userName` yet); every pre-existing test passes once `userName="Micheal"` has been added to its `render()` call.

- [ ] **Step 4: Rewrite `components/sidebar.tsx`**

Keep `NAV_ITEMS` but regroup the same 7 entries (same hrefs/icons/labels) into three arrays for section headers: `"Overblik"` → Dashboard; `"Arbejde"` → Kalender, Projekter, Timer, Materialer; `"Team"` → Medarbejdere, Beskeder. Each section header `<div>` gets `lg:hidden` added when `collapsed` (plain conditional class, not removed from the tree).

Root element stays a single `<nav aria-label="Primær navigation">` carrying today's exact mobile classes (`fixed left-0 top-0 h-full ... transition-[width,transform] duration-300 lg:translate-x-0 lg:z-20 ${open ? "translate-x-0" : "-translate-x-full"}`, plus `collapsed ? "lg:w-20" : "lg:w-64"` — note `transition-transform duration-200` becomes `transition-[width,transform] duration-300` so the new width change animates too, not just the mobile slide). The scrollable "links" region becomes a plain `<div className="relative flex-1 overflow-y-auto [overflow-x:hidden] ...">` (not a nested `<nav>` — a single `getByRole("navigation")` match matters for the existing tests). `relative` is required here: it's the pill's containing block, since the pill is `position: absolute` and this is its direct parent — without it the pill would anchor against `<nav>` itself (the next positioned ancestor, already `fixed`) and both the `left-2 right-2` span and the `useLayoutEffect`'s `translateY` math (computed relative to this div's own `getBoundingClientRect()`) would be wrong.

Every nav `<Link>` gets, in addition to its existing `href`/`onClick={onClose}`: `aria-label={item.label}` (always present — ARIA gives an explicit `aria-label` precedence over any visible or hidden text content, so the accessible name never depends on `collapsed`), `relative group` added to its className (`relative` so the tooltip below anchors to this link, not some ancestor; `group` for the tooltip's `group-hover`), and keeps its visible `<span className="label">{item.label}</span>` always rendered but with `collapsed ? "lg:hidden" : ""` added to its className. Add one new `<span aria-hidden="true" className={collapsed ? "hidden lg:group-hover:block ..." : "hidden"}>{item.label}</span>` per item for the collapsed-only hover tooltip (dark pill, positioned `absolute left-full top-1/2 -translate-y-1/2 ml-2`, matching the mockup's look) — `hidden` by default so it's inert except when both `collapsed` and hovered, at `lg:` and up only.

Unread dot: keep the exact existing `<span aria-label="Ulæste beskeder" className="... w-2 h-2 rounded-full bg-error ...">`, add `animate-nh-pulse-ring text-error` (from Step 1) for the pulse, and append `collapsed ? "lg:hidden" : ""` to its className (this is the fix for the one already-reported "slider/scrollbar" bug — carry the fix, not the original bug).

Collapse toggle button: new `<button type="button" aria-label={collapsed ? "Fold sidebar ud" : "Fold sidebar sammen"} onClick={onToggleCollapse} className="hidden lg:flex ...">` with a small chevron `<svg>` that flips via `className={collapsed ? "rotate-180" : ""}` plus `transition-transform`, placed in the brand row next to today's mobile-only close button (which stays `lg:hidden`, untouched).

Logo crop wrapper (only the `<img>`'s wrapper changes — the surrounding `<Link href="/dashboard" onClick={onClose}>` is untouched):

```tsx
<div className={`overflow-hidden transition-all duration-300 ${collapsed ? "lg:w-12" : ""}`}>
  <img src="/logo.svg" alt="Normann & Hansen" className="h-10 lg:h-14 w-auto max-w-none" />
</div>
```

(48px (`w-12`) is derived from the logo's own geometry: in `public/logo.svg`'s `0 0 1200 300` viewBox, the icon mark's paths span roughly x:[4,113] y:[5,111] locally; after the icon group's own `translate(49 51) scale(1.75)`, its right edge sits at x≈246.75 of 1200 — ≈20.6% of the full logo's width. At the sidebar's desktop logo height (`h-14` = 56px, so the full rendered logo is `56 * 1200/300` = 224px wide), 20.6% of 224px ≈ 46px; 48px (`w-12`) leaves a couple of px of breathing room. Only takes effect `lg:`-scoped — mobile always renders the full logo at its own `h-10` size, unaffected.)

CTA button: add `aria-label="Nyt projekt"` to the `<Link>`, add `collapsed ? "lg:justify-center lg:px-0" : ""` to its className, wrap its text in `<span className={collapsed ? "lg:hidden" : ""}>Nyt projekt</span>` (icon stays, always rendered).

Identity strip: new block above the existing Indstillinger/Log ud footer links, using `import { Avatar } from "@/components/ui/avatar"`: `<Avatar name={userName} size={32} />` plus a `<div className={collapsed ? "lg:hidden" : ""}>` holding `<p>{userName}</p>` and the literal, always-`"Ejer"` role label (this shell is only ever rendered for the owner role — no lookup needed). `Indstillinger`/`Log ud` keep their exact existing hrefs/`<form action={signOutAction}><button type="submit">` structure, just with `collapsed ? "lg:justify-center" : ""` added for icon-only centering and their own `<span className={collapsed ? "lg:hidden" : ""}>` wrapping their text.

Active-indicator pill (new, absolutely positioned as the nav-items `<div>`'s first child):

```tsx
const navListRef = useRef<HTMLDivElement>(null);
const pillRef = useRef<HTMLDivElement>(null);

useLayoutEffect(() => {
  const container = navListRef.current;
  const pill = pillRef.current;
  if (!container || !pill) return;
  const active = container.querySelector<HTMLElement>('[aria-current="page"]');
  if (!active) {
    pill.style.opacity = "0";
    return;
  }
  const containerRect = container.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  pill.style.transform = `translateY(${activeRect.top - containerRect.top}px)`;
  pill.style.height = `${activeRect.height}px`;
  pill.style.opacity = "1";
}, [pathname, collapsed]);
```

Each active `<Link>` keeps `aria-current="page"` exactly as `navLinkClasses`/`isActive` compute it today (`pathname.startsWith(item.href)`), but `navLinkClasses(true)` drops its current `bg-surface-container` and `scale-[0.98]` tokens — keep only `text-primary font-bold` (still enough to keep the existing "marks the current section as active" test passing, which only checks for `text-primary`). The background now comes solely from the pill; leaving the old background on the link too would make the newly-active item flash its own flat background instantly on click while the pill is still sliding into place behind it, defeating the slide. The pill `<div ref={pillRef}>` itself is `absolute left-2 right-2 rounded-lg bg-surface-container -z-10 transition-[transform,height] duration-300`, rendering behind the active link's own text/icon (`-z-10`) rather than needing the link to be transparent.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx dotenv -e .env.local -- vitest run components/sidebar.test.tsx`
Expected: PASS (all pre-existing tests plus the 6 new ones).

- [ ] **Step 6: Type-check**

Run: `npx tsc --noEmit`
Expected: no new errors (`owner-shell.tsx`'s `<Sidebar .../>` call site needs `userName={userName}` added — `OwnerShell` already receives `userName` as its own prop today, so this is a one-line addition; `collapsed`/`onToggleCollapse` are omitted here and default, wired for real in Task 2).

- [ ] **Step 7: Commit**

```bash
git add app/globals.css components/sidebar.tsx components/sidebar.test.tsx components/owner-shell.tsx
git commit -m "feat: collapsible icon-rail sidebar with sliding active pill"
```

---

## Task 2: `components/owner-shell.tsx` — lift `collapsed` state, persist it, thread it down

**Files:**
- Modify: `components/owner-shell.tsx`
- Create: `components/owner-shell.test.tsx`

**Interfaces:**
- Consumes: `Sidebar`'s `{ collapsed, onToggleCollapse, userName }` props (Task 1); `TopAppBar`'s new `collapsed?: boolean` prop (Task 3 — safe to pass now since it will default to `false` until Task 3 reads it).
- Produces: nothing new other tasks consume directly (this is the leaf that wires Tasks 1 and 3 together).

- [ ] **Step 1: Write the failing test**

Create `components/owner-shell.test.tsx` (no file exists today for this component):

```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { OwnerShell } from "./owner-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("@/app/actions", () => ({ signOutAction: vi.fn(), markNotificationsReadAction: vi.fn() }));
vi.mock("./live-updates", () => ({ LiveUpdates: () => null }));

const baseProps = {
  userName: "Micheal",
  notifications: [],
  hasUnreadMessages: false,
  searchProjects: [],
  searchCarpenters: [],
};

describe("OwnerShell collapse persistence", () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("defaults to expanded when nothing is stored", () => {
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    expect(screen.getByLabelText("Fold sidebar sammen")).toBeInTheDocument();
  });

  it("restores a collapsed state from localStorage on mount", () => {
    localStorage.setItem("nh-sidebar-collapsed", "true");
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    expect(screen.getByLabelText("Fold sidebar ud")).toBeInTheDocument();
  });

  it("persists the new state to localStorage when toggled", () => {
    render(<OwnerShell {...baseProps}><div /></OwnerShell>);
    fireEvent.click(screen.getByLabelText("Fold sidebar sammen"));
    expect(localStorage.getItem("nh-sidebar-collapsed")).toBe("true");
    expect(screen.getByLabelText("Fold sidebar ud")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/owner-shell.test.tsx`
Expected: FAIL (no persistence/toggle wiring yet).

- [ ] **Step 3: Implement**

Add to `OwnerShell`:

```tsx
const [collapsed, setCollapsed] = useState(false);

useEffect(() => {
  setCollapsed(localStorage.getItem("nh-sidebar-collapsed") === "true");
}, []);

function toggleCollapse() {
  setCollapsed((c) => {
    localStorage.setItem("nh-sidebar-collapsed", String(!c));
    return !c;
  });
}
```

Pass `collapsed`, `onToggleCollapse={toggleCollapse}`, and `userName={userName}` to `<Sidebar>`; pass `collapsed` to `<TopAppBar>`; change `<main>`'s className from the static `lg:ml-64` token to `` `${collapsed ? "lg:ml-20" : "lg:ml-64"}` `` (every other existing class on `<main>` stays).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx dotenv -e .env.local -- vitest run components/owner-shell.test.tsx components/sidebar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/owner-shell.tsx components/owner-shell.test.tsx
git commit -m "feat: persist sidebar collapse state and thread it to shell layout"
```

---

## Task 3: `components/top-app-bar.tsx` + `components/search-modal.tsx` — glass top bar, scroll shadow, restyled search trigger

**Files:**
- Modify: `components/top-app-bar.tsx`
- Create: `components/top-app-bar.test.tsx` (check first — none exists today)
- Modify: `components/search-modal.tsx` (trigger button only)

**Interfaces:**
- Consumes: `collapsed?: boolean` (from Task 2's `OwnerShell`).
- Produces: nothing new other tasks consume.

- [ ] **Step 1: Confirm no test file exists yet**

Run: `ls components/top-app-bar.test.tsx 2>/dev/null || echo "none — creating it"`

- [ ] **Step 2: Write the failing test**

Create `components/top-app-bar.test.tsx`:

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TopAppBar } from "./top-app-bar";

vi.mock("@/app/actions", () => ({ markNotificationsReadAction: vi.fn() }));

const baseProps = { userName: "Micheal", notifications: [], searchProjects: [], searchCarpenters: [] };

describe("TopAppBar", () => {
  it("has no scroll shadow initially and gains one after scrolling", () => {
    render(<TopAppBar {...baseProps} />);
    const header = screen.getByRole("banner");
    expect(header).not.toHaveClass("shadow-sm");
    Object.defineProperty(window, "scrollY", { value: 10, configurable: true });
    fireEvent.scroll(window);
    expect(header).toHaveClass("shadow-sm");
  });

  it("offsets less from the left edge when collapsed", () => {
    const { rerender } = render(<TopAppBar {...baseProps} collapsed={false} />);
    expect(screen.getByRole("banner")).toHaveClass("lg:ml-64");
    rerender(<TopAppBar {...baseProps} collapsed={true} />);
    expect(screen.getByRole("banner")).toHaveClass("lg:ml-20");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/top-app-bar.test.tsx`
Expected: FAIL.

- [ ] **Step 4: Implement**

Add `"use client"` to the top of `components/top-app-bar.tsx` (it has none today; adding a scroll listener needs it). Add:

```tsx
const [scrolled, setScrolled] = useState(false);
useEffect(() => {
  function onScroll() { setScrolled(window.scrollY > 0); }
  window.addEventListener("scroll", onScroll);
  return () => window.removeEventListener("scroll", onScroll);
}, []);
```

Add `collapsed?: boolean` to its props (default `false`). Change the `<header>` className's two hardcoded tokens from static `lg:w-[calc(100%-16rem)] lg:ml-64` to `` `${collapsed ? "lg:w-[calc(100%-5rem)] lg:ml-20" : "lg:w-[calc(100%-16rem)] lg:ml-64"}` ``; replace the plain `bg-background` with `backdrop-blur-md bg-background/80`; append `` `${scrolled ? "shadow-sm border-b border-surface-variant" : "border-b border-transparent"}` `` plus a `transition-shadow duration-200` class. Leave `<SearchModal>`, `<NotificationBell>`, and the avatar block structurally untouched.

- [ ] **Step 5: Restyle `SearchModal`'s trigger button only**

In `components/search-modal.tsx`, change only the first returned `<button>` (the one with `onClick={() => setOpen(true)}`): keep its `onClick` and `hidden md:flex`, restyle its visual content to an icon + "Søg…" placeholder-style text + a small `⌘K` `<kbd>` chip (reuse the `bg-surface-container-low` / `border-surface-variant` token family already used elsewhere in the file). Do not touch anything below that button (the keyboard-shortcut `useEffect`, `open`/`query`/`results` state, or the modal markup).

- [ ] **Step 6: Run tests to verify they pass**

Run: `npx dotenv -e .env.local -- vitest run components/top-app-bar.test.tsx components/owner-shell.test.tsx`
Expected: PASS.

- [ ] **Step 7: Type-check and lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: clean.

- [ ] **Step 8: Commit**

```bash
git add components/top-app-bar.tsx components/top-app-bar.test.tsx components/search-modal.tsx
git commit -m "feat: sticky glass top bar with scroll shadow and restyled search trigger"
```

---

## Task 4: `components/dashboard/count-up.tsx` — new client component

**Files:**
- Create: `components/dashboard/count-up.tsx`
- Create: `components/dashboard/count-up.test.tsx`

**Interfaces:**
- Produces: `export function CountUp({ value, durationMs = 600 }: { value: number; durationMs?: number }): JSX.Element` — Task 5 imports and renders this in place of a plain number.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { CountUp } from "./count-up";

describe("CountUp", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("ends on the exact target value", () => {
    vi.useFakeTimers();
    render(<CountUp value={4} />);
    act(() => { vi.runAllTimers(); });
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("renders the target value immediately with no animation when reduced motion is preferred", () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    render(<CountUp value={7} />);
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("clears its interval on unmount without throwing", () => {
    vi.useFakeTimers();
    const { unmount } = render(<CountUp value={10} />);
    unmount();
    expect(() => vi.runAllTimers()).not.toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/count-up.test.tsx`
Expected: FAIL — module doesn't exist.

- [ ] **Step 3: Implement `CountUp`**

`"use client"` component. On mount: if `window.matchMedia?.("(prefers-reduced-motion: reduce)").matches`, render `value` directly, no interval. Otherwise step from `0` to `value` in increments of `Math.max(1, Math.round(value / 20))` on a `setInterval(..., Math.max(16, Math.round(durationMs / 20)))`, clamping to `value` and clearing the interval both when the count reaches it and in the effect's cleanup function. Render the current count in a plain `<span>`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/count-up.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/count-up.tsx components/dashboard/count-up.test.tsx
git commit -m "feat: add CountUp component for the dashboard hero stats"
```

---

## Task 5: `components/dashboard/daily-briefing.tsx` — decorative pattern + CountUp

**Files:**
- Modify: `components/dashboard/daily-briefing.tsx`
- Create: `components/dashboard/daily-briefing.test.tsx` (none exists today)

**Interfaces:**
- Consumes: `CountUp` from Task 4 (`import { CountUp } from "./count-up"`).

- [ ] **Step 1: Write the test pinning current behavior**

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DailyBriefing } from "./daily-briefing";

describe("DailyBriefing", () => {
  it("still renders the Danish attention sentence and the carpenter ratio", () => {
    render(
      <DailyBriefing dayLabel="Mandag d. 21. december" loggedCount={4} totalCarpenters={6} activeProjectsCount={3} notificationCount={2} />
    );
    expect(screen.getByText(/2 sager kræver din opmærksomhed/)).toBeInTheDocument();
    expect(screen.getByText("/6")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it already passes against the current implementation**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/daily-briefing.test.tsx`
Expected: PASS — this pins today's behavior as the baseline before Step 3's refactor; if it fails, the test is wrong and must be corrected to match current output before continuing.

- [ ] **Step 3: Implement**

Replace the two literal `{loggedCount}/{totalCarpenters}` and `{activeProjectsCount}` number renders with `<CountUp value={loggedCount} />/{totalCarpenters}` and `<CountUp value={activeProjectsCount} />`. Add one decorative inline `<svg aria-hidden="true">` (three concentric circles, `stroke="white"`, low opacity, `className="absolute -right-10 -top-16 opacity-10 pointer-events-none"`) matching the mockup. No other prop or copy change.

- [ ] **Step 4: Run test to verify it still passes**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/daily-briefing.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/daily-briefing.tsx components/dashboard/daily-briefing.test.tsx
git commit -m "feat: animate the daily briefing's hero numbers and add a decorative pattern"
```

---

## Task 6: `components/dashboard/summary-cards.tsx` — icon badges, accent bar, hover lift

**Files:**
- Modify: `components/dashboard/summary-cards.tsx`

**Interfaces:** none new.

- [ ] **Step 1: Confirm the existing tests describe today's baseline**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/summary-cards.test.tsx`
Expected: PASS (baseline, before this task's styling-only change).

- [ ] **Step 2: Implement**

Each of the four tiles gets: a `material-symbols-outlined` icon in a small rounded colored badge in its header row (`group` for the logged-hours tile, `architecture` for active projects, `schedule` for hours-today, `priority_high` for missing registrations — matching the mockup), a 3px-wide left accent bar (`absolute left-0 top-0 h-full w-[3px]`, colored `bg-primary` / `bg-secondary` / `bg-tertiary` / `bg-error` respectively, each tile wrapper needs `relative overflow-hidden` added for it), and hover lift added directly to the local `CARD_CLASSES` string (`hover:-translate-y-0.5 hover:shadow-md transition-all duration-200`). `summary-cards.tsx` builds its own `<div className={CARD_CLASSES}>` today rather than using the shared `<Card>` — keep that pattern; this task never touches `components/ui/card.tsx`. Every existing label string, the computed hours value, and the `/ 6`-style ratio markup stay byte-identical (tested).

- [ ] **Step 3: Run test to verify nothing broke**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/summary-cards.test.tsx`
Expected: PASS, unchanged.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/summary-cards.tsx
git commit -m "feat: icon badges, accent bar and hover lift on dashboard summary tiles"
```

---

## Task 7: `components/ui/live-badge.tsx` + `components/dashboard/live-activity.tsx` — pulsing live badge, timeline layout

**Files:**
- Modify: `components/ui/live-badge.tsx`
- Modify: `components/ui/primitives.test.tsx`
- Modify: `components/dashboard/live-activity.tsx`

**Interfaces:**
- Produces: `LiveBadge({ pulse?: boolean })` — `pulse` defaults to `false` (pixel-identical to today for every other caller).

- [ ] **Step 1: Write the failing test**

Add to `components/ui/primitives.test.tsx`'s `LiveBadge` describe block:

```tsx
it("adds the pulsing-ring animation to the dot only when pulse is true", () => {
  const { rerender } = render(<LiveBadge />);
  expect(document.querySelector(".animate-nh-pulse-ring")).not.toBeInTheDocument();
  rerender(<LiveBadge pulse={true} />);
  expect(document.querySelector(".animate-nh-pulse-ring")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/ui/primitives.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

`LiveBadge({ pulse = false }: { pulse?: boolean })` — add `pulse ? "animate-nh-pulse-ring text-[#00875A]" : ""` (the `animate-nh-pulse-ring` utility from Task 1's `app/globals.css` addition; `text-[#00875A]` gives the `::after` ring its `currentColor`) to the existing dot `<span>`'s className. Text stays `"Opdateres live"`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx dotenv -e .env.local -- vitest run components/ui/primitives.test.tsx`
Expected: PASS.

- [ ] **Step 5: Restyle `live-activity.tsx`**

Pass `pulse` to its `<LiveBadge />` call. Replace the flat `border-t`-separated row list with a timeline: a thin absolutely-positioned vertical line down the left side of the list (`absolute left-[5px] top-1 bottom-1 w-px bg-surface-variant`), each row getting a small dot (`bg-primary` for the two most recent rows by index, `bg-outline-variant` otherwise, matching the mockup's pattern) instead of the plain `border-t` separator. The `expanded`/`INITIAL_VISIBLE`/`EXPANDED_EXTRA`/"Se mere"/"Se mindre" logic and item counts are untouched — this only changes the per-row wrapper markup and the badge.

- [ ] **Step 6: Run test to verify the existing suite still passes**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/live-activity.test.tsx components/ui/primitives.test.tsx`
Expected: PASS, unchanged (these tests assert on text/counts, not row markup).

- [ ] **Step 7: Commit**

```bash
git add components/ui/live-badge.tsx components/ui/primitives.test.tsx components/dashboard/live-activity.tsx
git commit -m "feat: pulsing live badge and timeline layout for dashboard activity feed"
```

---

## Task 8: `components/dashboard/active-projects-list.tsx` — CSS grow-in progress bars

**Files:**
- Modify: `components/dashboard/active-projects-list.tsx`
- Modify: `app/globals.css`
- Create: `components/dashboard/active-projects-list.test.tsx` (check first — none exists today)

**Interfaces:** none new.

- [ ] **Step 1: Add the grow keyframe**

Append to `app/globals.css`:

```css
@keyframes nh-grow-pct {
  from { width: 0; }
  to { width: var(--nh-pct); }
}
.animate-nh-grow-pct {
  animation: nh-grow-pct 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  .animate-nh-grow-pct { animation: none; width: var(--nh-pct); }
}
```

- [ ] **Step 2: Write the failing test**

Create `components/dashboard/active-projects-list.test.tsx` (or add to it if Step 0 found one):

```tsx
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ActiveProjectsList } from "./active-projects-list";

describe("ActiveProjectsList progress bars", () => {
  it("sets the progress bar's width via a CSS custom property matching progressPct, including 0", () => {
    render(
      <ActiveProjectsList
        projects={[{ id: 1, name: "Service", address: "Industrivej 7", progressPct: 0 }]}
      />
    );
    const bar = document.querySelector(".animate-nh-grow-pct") as HTMLElement;
    expect(bar.style.getPropertyValue("--nh-pct")).toBe("0%");
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/active-projects-list.test.tsx`
Expected: FAIL.

- [ ] **Step 4: Implement**

Replace the row's progress-bar inner `<div style={{ width: ... }}>` with:

```tsx
<div
  className="animate-nh-grow-pct h-full rounded-full"
  style={{ "--nh-pct": `${p.progressPct}%`, background: DOT_COLORS[i % DOT_COLORS.length] } as React.CSSProperties}
/>
```

Keep everything else in the file (the `Link`, truncation, `DOT_COLORS` cycling, "Se alle" link) unchanged.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/active-projects-list.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add components/dashboard/active-projects-list.tsx app/globals.css components/dashboard/active-projects-list.test.tsx
git commit -m "feat: animate active-projects progress bars in on mount via CSS"
```

---

## Task 9: `app/(owner)/dashboard/page.tsx` — staggered entrance

**Files:**
- Modify: `app/globals.css` (add the rise-in keyframe)
- Modify: `app/(owner)/dashboard/page.tsx`

**Interfaces:** none new.

- [ ] **Step 1: Add the rise-in keyframe**

Append to `app/globals.css`:

```css
@keyframes nh-rise-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-nh-rise {
  animation: nh-rise-in 0.4s cubic-bezier(0.4, 0, 0.2, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  .animate-nh-rise { animation: none; }
}
```

- [ ] **Step 2: Implement**

Wrap each of `DashboardPage`'s top-level returned blocks (the `<h1>` greeting, `<DailyBriefing>`, `<SummaryCards>`, the first `grid` row, the second `grid` row) in a `<div className="animate-nh-rise" style={{ animationDelay: "<n>ms" }}>`, staggered in increments of roughly 60ms in the order they appear (e.g. 0, 60, 120, 180, 240) — matching the mockup's stagger. This repo has no direct test for any `page.tsx` file (confirmed: `find app -name "page.test.tsx"` → none) — this change carries no new logic, so it adds none either, consistent with that existing convention.

- [ ] **Step 3: Run the full test suite, type-check, and lint**

Run: `npm run test && npx tsc --noEmit && npm run lint`
Expected: all green — this is the first point where every earlier task's pieces are assembled on the real page.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css "app/(owner)/dashboard/page.tsx"
git commit -m "feat: stagger the dashboard's sections in on load"
```

---

## Task 10: `components/dashboard/weather-forecast.tsx`, `material-deliveries.tsx`, `quick-actions.tsx` — polish pass

**Files:**
- Modify: `components/dashboard/weather-forecast.tsx`
- Modify: `components/dashboard/material-deliveries.tsx`
- Modify: `components/dashboard/quick-actions.tsx`

**Interfaces:** none new.

- [ ] **Step 1: Confirm the existing test describes today's baseline**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/material-deliveries.test.tsx`
Expected: PASS (no test exists yet for `weather-forecast`/`quick-actions` — none to add; this task is visual polish only, already covered by the Dashboard-level rendering these components get in `page.tsx`).

- [ ] **Step 2: Implement**

- `material-deliveries.tsx`: add a small `local_shipping` icon ahead of each request's item/quantity line (matching the mockup); no copy/prop change — `"Ingen godkendte anmodninger afventer levering."` stays exact.
- `weather-forecast.tsx`: minor spacing/icon-size polish only; `"Vejrudsigt — Vordingborg"`, the `DMI` label, and the per-day structure stay exact.
- `quick-actions.tsx`: add a small icon to each of the three real action chips (`calendar_today` / `task_alt` / `chat`) and to the inert "Ny opgave" placeholder (`add_task`), plus a stronger hover treatment on the existing chip classes (extend `hover:bg-surface-container-low hover:border-primary` with `hover:-translate-y-0.5 transition-all`). No copy/behavior change; the inert placeholder (and its existing explanatory comment) stays inert.

- [ ] **Step 3: Run tests to verify nothing broke**

Run: `npx dotenv -e .env.local -- vitest run components/dashboard/material-deliveries.test.tsx components/dashboard/summary-cards.test.tsx components/dashboard/live-activity.test.tsx`
Expected: PASS.

- [ ] **Step 4: Full suite, type-check, lint — final check for the whole redesign**

Run: `npm run test && npx tsc --noEmit && npm run lint`
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/weather-forecast.tsx components/dashboard/material-deliveries.tsx components/dashboard/quick-actions.tsx
git commit -m "feat: icon and hover polish for weather, materials and quick actions cards"
```
