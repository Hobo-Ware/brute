---
trigger: glob
globs: '**'
description: 'Pure functions, immutability, early exits, function design, type safety and comment discipline.'
applyTo: '**'
---

# Code Principles

## Pure core, side effects at the edges

- Same input, same output. Business rules (progression, planning, phase math,
  backup migrations) are pure functions that take data and return data.
- IndexedDB, `fetch`, timers, `Date.now()`, the DOM and `localStorage` are side
  effects. They live in state modules, components and the Worker's handlers,
  never in `engine/`, `body/` or `model/`.
- Pass the clock or "today" in as a parameter instead of reading it inside.

## Immutability

- `const` over `let`. Need a new value, make a new variable.
- `map`, `filter`, `reduce` for simple transforms. A plain `for` loop is fine
  when it reads clearer than a clever `reduce`.
- Use `readonly` types (`Readonly<T>`, `ReadonlyArray<T>`) for data that is
  passed around and never changed.

## Early exits

- Check error cases first and return early. No nested `if` pyramids; flatten
  them with guard clauses or split the function.

## Function design

- One function, one job, named for what it does.
- 3 or more parameters: take one object parameter.
- Pass dependencies (the database, a fetch function, the clock) in as
  parameters so the function can be tested without mocks.
- Declare helpers above the functions that call them. Files read top-down.

## Type safety

- Strict TypeScript. No `any`; use a real type or `unknown` plus a check.
- Never use the non-null assertion `!`. Handle `null` and `undefined` with
  `?.`, `??` or a guard.
- Prefer `.at(i)` over `[i]` when the index may be out of range, so the type
  says `T | undefined`.
- Make lists of cases exhaustive: a `Record<Union, X>` map, or a `switch` whose
  default assigns to `never`, so adding a member breaks the build until every
  use handles it.

## Simplicity

- Readability over cleverness. If a solution feels complex, step back.
- Do not add a library for something a few lines of code can do.

## Comment discipline

Default: write no comment. Names, types and structure carry the intent. If code
needs a comment to explain what it does, rewrite the code.

Do not write:

- Restatements (`// save the set`), step labels (`// Step 1`).
- History (`// replaces the old loop`). That belongs in the commit message.
- Justifications (`// this is fine because ...`). Fix the code or move it to the
  PR.
- Commented-out code, or a bare TODO without an issue link.

Acceptable:

- A hidden constraint from something we cannot change (a browser quirk, a
  WebAuthn or D1 limit).
- A workaround for a known external bug, with a link.
- Lint suppressions for a rule that is wrong in that spot, with the reason.

Before finishing, re-read every comment you added and delete the ones a reader
with the diff and the commit message would not need.
