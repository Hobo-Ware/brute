---
trigger: model_decision
globs: '{src/worker/**,migrations/**,wrangler.jsonc}'
description: 'The Cloudflare Worker: Hono routes, the shared sign-in session, Drizzle on D1, schema design and deploys.'
applyTo: '{src/worker/**,migrations/**,wrangler.jsonc}'
---

# Worker

One Worker serves the static build and answers `/api/*` only
(`assets.run_worker_first`). Everything else is the static app.

## Code

- Hono for routing. Handlers stay thin: read input, call a pure function or a
  query, shape the response.
- Sign-in is not ours. The shared sign-in server (`hobopass`) owns accounts,
  passkeys and email confirmation. The Worker reads the session with
  `env.HOBOPASS.getSession(cookie)` and treats an unconfirmed email as signed
  out. Do not add a sign-in method or a session store here.
- The `user` row mirrors the sign-in account id and is created the first time
  the Worker sees it. The old better-auth tables stay in the database, unused.
- `POST /api/hobopass/account-deleted` needs no session. It verifies the
  `Hobopass-Signature` header with `APP_HOOK_SECRET` and answers 503 when the
  secret is unset.
- Tests inject a fake `HOBOPASS` binding. There is no dev-only sign-in bypass.
- Drizzle on D1. Schema in `src/worker/schema.ts`, migrations in `migrations/`
  via drizzle-kit. Never edit a migration that has been applied; add a new one.
- The Worker has its own tsconfig. `bun run check` type-checks it with `tsc`;
  `svelte-check` alone misses it.
- Secrets (`APP_HOOK_SECRET`) are set on the Worker with wrangler, never in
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
