# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> **Status: template.** This repository has no code yet. The sections below are
> scaffolding — replace every `<placeholder>` with the real value as soon as it
> exists (first `package.json`, first framework choice, first test file), and
> delete any section that ends up not applying. A CLAUDE.md that lists commands
> which don't exist or describes an architecture that isn't there yet is worse
> than no CLAUDE.md — keep this file truthful to the current state of the repo,
> not the intended one.

## Commands

Fill these in from the actual scripts in `package.json` (or equivalent) once
they exist. Don't guess at flags — copy them from the script definition.

```bash
<package manager> install          # install dependencies
<package manager> run dev          # start the local dev server
<package manager> run build        # production build
<package manager> run lint         # lint
<package manager> run typecheck    # type check, if the stack is typed
<package manager> test             # full test suite
<package manager> test <path>      # single test file
<package manager> test -t "<name>" # single test by name, if the runner supports it
```

If the project ends up polyglot (e.g. a separate frontend/backend, or a
monorepo with multiple packages), split this section by workspace and note
which directory each command must be run from.

## Architecture

Once real code exists, this section should explain the things a new
contributor can't get from `ls` or a single file read — the parts that
require tracing through several files to understand. For a webapp, that
typically means:

- **Request/render flow** — how a request or route becomes a rendered page:
  routing setup, server vs. client rendering split, where layouts/middleware
  sit in that pipeline.
- **Data layer** — where data comes from (API routes, external services, a
  database), how it gets to components (fetch-on-render, a query library,
  server actions), and where the schema/types are defined relative to where
  they're consumed.
- **State management** — what's local component state vs. global/shared
  state, and which mechanism owns the global part.
- **Auth**, if any — where the session/token lives, what enforces access
  control, and whether that enforcement happens client-side, server-side, or
  both.
- **Boundaries that aren't obvious from folder names** — e.g. a `lib/`
  that's actually two unrelated concerns, or a shared package consumed by
  multiple apps in a monorepo.

Keep this section about the *shape* of the system, not an inventory of every
file — a directory listing is one `ls` away and shouldn't be duplicated here.

## Conventions worth stating explicitly

Only add an entry here if it's a real decision this project has made that
isn't the tool's own default and isn't obvious from reading one file — e.g.
"errors from the API layer are typed unions, not thrown exceptions" or "all
dates are stored and passed as UTC ISO strings, converted to local time only
at the render boundary." Delete this section if there's nothing like that
yet.
