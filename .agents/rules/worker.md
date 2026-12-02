---
trigger: model_decision
globs: '{src/worker/**,migrations/**,wrangler.jsonc}'
description: 'The Cloudflare Worker: Hono routes, better-auth passkeys, Drizzle on D1, schema design and deploys.'
applyTo: '{src/worker/**,migrations/**,wrangler.jsonc}'
---

# Worker

One Worker serves the static build and answers `/api/*` only
(`assets.run_worker_first`). Everything else is the static app.

## Code

- Hono for routing. Handlers stay thin: read input, call a pure function or a
  query, shape the response.
- Auth is better-auth with the passkey plugin. Do not add email, password or
  social sign-in; the spec rules them out.
- Drizzle on D1. Schema in `src/worker/schema.ts`, migrations in `migrations/`
  via drizzle-kit. Never edit a migration that has been applied; add a new one.
- The Worker has its own tsconfig. `bun run check` type-checks it with `tsc`;
  `svelte-check` alone misses it.
- Passkey sign-up routes sit behind the `SIGNUP_LIMIT` rate limit binding.
- Secrets (`BETTER_AUTH_SECRET`) are set on the Worker with wrangler, never in
  `wrangler.jsonc` or the repo. Locally they live in the gitignored
  `.dev.vars`.

## Schema design

Keep tables lean. A column nobody reads costs space on every row and a
migration to remove.

- Every column needs a reader in shipped code today.
- Never store the same fact twice or a value computable from another column.
- Nullable only when `NULL` means something the reader acts on.
- Smallest type that fits. Typed columns over JSON for anything filtered or
  sorted on.

## Deploys

- Manual only: `bun run deploy` (build, then `wrangler deploy`). No CI deploy.
- Deploying needs the owner's yes, every time.
- After a deploy the edge can serve the old `version.json` for about 30
  seconds. Check again before calling a deploy failed.
