---
trigger: glob
globs: '**'
description: 'What brute is, the stack, layout, commands, commits and the rules for a public repo.'
applyTo: '**'
---

# Project Guidelines

## What this is

brute is a phone-first gym tracker built as an offline web app. Data lives on
the phone. The only server call is the opt-in cloud backup to the app's own
Worker. The full spec is [docs/SPEC.md](../../docs/SPEC.md); it wins over
anything here.

## Stack

| Part | Choice |
| --- | --- |
| App | SvelteKit 2, Svelte 5 runes, TypeScript strict, `adapter-static` to `build/` |
| Local data | Dexie on IndexedDB (database `brute`) |
| Cloud backup | Hono Worker, better-auth with the passkey plugin, Drizzle on D1 |
| PWA | SvelteKit service worker, web manifest |
| Tests | Vitest for logic, Playwright for flows at 390x844 |
| Quality | Prettier, ESLint, `svelte-check`, `tsc` for the Worker |
| Hosting | One Cloudflare Worker serves the static build and answers `/api/*` |

## Layout

```
src/
  routes/          # screens: This week (/), Routines, Me, workout, summary
  lib/
    engine/        # progression engine - pure, no UI, storage or clock
    body/          # Me tab math (phases, targets) - pure
    model/         # types, exercise library, colors, factories
    state/         # app state in runes, planning and routine operations
    storage/       # Dexie database, backup export/import and migrations
    cloud/         # passkey backup: crypto, debounce, timing
    workout/       # active workout flow
    i18n/          # t(), en.ts, ru.ts
    ui/            # components and small UI helpers
  service-worker/  # offline cache and updates
  worker/          # Cloudflare Worker for /api/*
migrations/        # D1 migrations (drizzle-kit)
tests/             # Playwright flows (*.e2e.ts) and helpers
```

`#lib` and `#lib/*` map to `src/lib` (package.json `imports`). Use them instead
of long relative paths.

## Commands

bun is the package manager. Never use `npm install`. The full gate must pass
before every push:

```sh
bun run lint      # prettier --check + eslint
bun run check     # svelte-kit sync + svelte-check + tsc for the Worker
bun run test      # vitest
bun run build
bun run test:e2e  # playwright: app project + cloud project (wrangler dev --local)
```

- In a fresh worktree run `bunx svelte-kit sync` first, or lint fails on
  missing generated types.
- The cloud e2e project needs a gitignored `.dev.vars` with a local
  `BETTER_AUTH_SECRET`.
- Read a gate's exit code directly (`cmd > log 2>&1; echo $?`), never through a
  pipe.

## Commits

- Conventional Commits only: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`,
  `chore:`, `perf:`. Scopes follow the area: `me`, `backup`, `pwa`, `i18n`,
  `workout`, `routines`, `week`, `api`, `ui`, `engine`.
- One logical change per commit, imperative subject under about 50 chars.
- Plain hyphens only in commits, PRs, docs and interface text. No em dashes or
  en dashes.
- Stage explicit paths, never `git add -A` or `git add .`.

## This repo is public

- Never commit personal routines, training data, screenshots of someone's
  notes, or names of private people.
- `private/` is gitignored local starter data for manual testing. Never copy
  its contents into code, tests, commits or PRs.
- Tests and demo screenshots use made-up data.
- No analytics and no third-party requests at runtime.
- Never commit raw PNGs. Compress any image that gets committed.

## Shipping

Deploying, merging and anything that changes DNS needs the owner's own yes.
Deploys are manual (`bun run deploy`); see `worker.md`.

## Rule files

- YAML frontmatter values (`globs`, `applyTo`, `description`) use single
  quotes. Always keep `applyTo` so Copilot reads the file too.
