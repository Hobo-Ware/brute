Before implementing anything, find which area you are working in and read the
matching rule file from `.agents/rules/` (only the core rules auto-load via
AGENTS.md):

- Screens and components (`src/routes/**`, `src/lib/ui/**`, `*.svelte`),
  strings (`src/lib/i18n/**`): read `ui.md`
- Local data, backup and restore (`src/lib/storage/**`, `src/lib/cloud/**`,
  `src/lib/state/cloud.svelte.ts`): read `storage.md`
- The Worker (`src/worker/**`, `migrations/**`, `wrangler.jsonc`): read
  `worker.md`
- Service worker and app updates (`src/service-worker/**`,
  `src/lib/ui/sw.ts`, `src/lib/ui/updates.ts`): read `pwa.md`
- Tests: `testing.md` (already loaded as core)
- Everything else: `project.md`, `code-principles.md`, `implementation.md`
  (already loaded as core)

If a task seems to conflict with `docs/SPEC.md`, stop and say so. Propose a
change to the spec instead of drifting from it.

@AGENTS.md
