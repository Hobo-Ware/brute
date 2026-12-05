---
trigger: glob
globs: '**/*.{spec,e2e}.ts'
description: 'Vitest and Playwright conventions, flaky tests, and how to prove a claim.'
applyTo: '**/*.{spec,e2e}.ts'
---

# Testing Guidelines

## What to test where

- **Vitest** (`*.spec.ts`, next to the source file): pure logic. The engine,
  phase math, planning rules, routine operations, backup migrations, crypto
  helpers. No mocks needed when dependencies are passed in.
- **Playwright** (`tests/*.e2e.ts`): user flows on a 390x844 phone viewport.
  The `app` project runs against `vite preview`; the `cloud` project starts
  `wrangler dev --local` with a local D1 and no sign-in server, so it covers
  only what needs no session.
- Test behaviour, not implementation. Assert what the user or caller sees.
- Tests use made-up data only. Nothing from `private/`.

## Screen checks

The screen tests fail on layout shift above 0.01, on anything poking out of its
box, and on blank scroll below tab pages. Linux CI fonts render wider than
macOS, so long text (Russian especially) that barely fits locally can overflow
on CI. Leave room.

## Waiting

- Never wait with a fixed sleep or a fixed number of ticks. Wait for the
  condition: `expect.poll(...)`, a locator assertion, or the promise that
  settles.
- Before `page.reload()` after a UI change, poll until the IndexedDB write has
  landed. Reloading early is the flake we hit most.
- Unit tests around the cloud upload debounce wait until the upload settles.

## Flaky tests

A flaky-test fix is proven only when the fixed test passes every run of a loop
(say 30), and the same test with the fix removed fails some of them. Put both
counts and the loop command in the commit or PR body. A failure in code the
branch changed is not a flake.

## Negative assertions

"X is not shown" only proves something while the data that would show X is
there. Assert that precondition in the same test, or the check passes for the
wrong reason.

## Claiming something works

- A pass claim needs the gate's own exit code, read without a pipe.
- Claim only what the check covered.
- A behaviour claim (a screen shows some text, a drag works) needs the input
  driven in the running app and a screenshot you looked at.
- A mocked test proves the code around the mock. Say what the mock replaced.
- Say plainly what is not verified, such as the sign-in round trip through the real sign-in server.
