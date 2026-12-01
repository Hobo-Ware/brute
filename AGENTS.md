# Agent guide

## What this repo is

brute, a phone-first gym tracker built as an offline web app. The full product
and technical spec is in [docs/SPEC.md](docs/SPEC.md). Read it all before
writing code. If the spec is wrong or unclear, say so and propose a change to
it. Never drift from it silently.

## Rules

- This repo is **public**. Never commit personal routines, training data,
  screenshots of someone's notes, or names of private people.
- `private/` is ignored by git. It holds local starter data for manual testing.
  Never copy its contents into code, tests, commits or pull requests.
- Tests and demo screenshots use made-up data.
- The progression engine stays pure: no UI, storage or clock access inside it.
- The cases in section 8 of the spec are fixed. Do not change an expected value
  to make a test pass.
- A fix never regresses what already works.
- No analytics or third-party requests at runtime. The only server calls are the
  opt-in cloud backup to the app's own Worker.
- Use plain hyphens in commits, pull requests and interface text.

## Commands

The package manager is bun. Step 1 of the build must add these scripts. The
full gate, which must pass before every push:

```sh
bun run lint
bun run check
bun run test
bun run build
bun run test:e2e
```

## Shipping

Deploying, merging and anything that changes DNS needs the owner's own yes.
