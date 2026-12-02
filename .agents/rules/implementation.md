---
trigger: glob
globs: '**'
description: 'How to approach a change: find existing patterns, naming, modules, no regressions, review bots and keeping these rules current.'
applyTo: '**'
---

# Implementation Approach

## Before writing code

1. Read the parts of `docs/SPEC.md` your change touches. If the spec is wrong or
   unclear, say so and propose a change to it.
2. Search for an existing pattern first: a similar screen, a helper in
   `src/lib`, a test helper in `tests/`. Follow it.
3. Two plausible readings of a request: name both and ask. Do not pick one
   silently.

## A fix never regresses what already works

Before changing behaviour, keep a set of cases known to be right (passing
tests, approved screenshots, the spec's section 8 cases) next to the broken
ones. Run every change against both: the broken cases must improve, and no good
case may newly fail. The section 8 engine cases are fixed: never change an
expected value to make a test pass.

## Naming

- PascalCase: components (`SetRow.svelte`), types and interfaces.
- camelCase: variables, functions, helper files (`routineOps.ts`).
- ALL_CAPS: module-level constants only (`BACKUP_VERSION`).
- Files that use runes end in `.svelte.ts`.

## Modules

- Import from the file that owns a symbol. Do not add barrel files that only
  re-export siblings.
- Extract a helper into its own file when a second module needs it, or when its
  edge cases deserve their own tests. Until then it stays, unexported, in its
  caller's file.

## Keep state in the URL when it should survive a link

Tabs, open sheets and filters that someone may want to share or come back to
belong in URL search params. Update them with `replaceState` so they do not
flood the back stack.

## Review bots never change the approved design

An AI reviewer judges one diff at a time and does not know what the owner
picked. Before fixing a bot finding, check it against the spec and the owner's
decision. A fix that removes or replaces a mechanism the owner chose is not a
routine fix: reply `Leaving as-is - <reason>` or ask the owner. Stop a review
loop once a round finds no real bug.

## After writing code

When a change sets a new pattern (a second similar helper, a naming rule, a fix
for a mistake that keeps coming back), add it to the matching rule file:

- General: this file or `code-principles.md`. Area-specific: the area's file.
- Keep examples abstract: placeholder names, the smallest snippet that shows
  the pattern, the reason, and one or two real files as references.
- Document a pattern when a later session would reuse it, not for a one-off.
- One-off scripts (a probe, a migration run once) never reach main.
