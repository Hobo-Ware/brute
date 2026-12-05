# brute

A fun, colorful gym tracker. Plan your week, build routines as cards, snap
exercises into supersets, press a very satisfying DONE button, and see what to
lift next time.

> **Status:** v1 is live. The app is at [brute.hoboware.dev/app](https://brute.hoboware.dev/app/)
> and the presentation site, built from `site/`, is on the front page.
> The spec is in [docs/SPEC.md](docs/SPEC.md).

## What it does

- Show one week at a glance, with your workouts as colorful pills you can drag
- Build routines by dragging cards, including supersets
- Track sets per leg or per arm, timed holds and cardio
- Suggest your next weight or reps from what you lifted and how hard it felt
- Keep a simple body diary on the Me tab: phases with calorie targets, daily weight and calories, measurements and a phase timeline
- Work offline, with your data kept on your own phone, and optionally back it up to your Hoboware account

## Privacy

Everything you log stays on your phone, in the browser's own storage. There are
no accounts unless you turn on cloud backup, no analytics and no third-party
requests. Cloud backup signs you in through the shared Hoboware sign-in server
(a passkey and a confirmed email), and when that passkey supports it, the backup
is encrypted on your phone before upload.

## How it's built

- SvelteKit and Svelte 5, built as static files, with an offline service worker
- Dexie on IndexedDB for local data
- A Cloudflare Worker that serves the app and the opt-in backup API (Hono,
  sessions from the shared Hoboware sign-in server, Drizzle on D1)
- Vitest for logic, Playwright for flows on a phone-sized screen

## Run it

You need [bun](https://bun.sh).

```sh
bun install
bun run dev
```

The full check before every push (CI runs the same on every pull request):

```sh
bun run lint && bun run check && bun run test && bun run build && bun run test:e2e
```

## Configuration

Sign-in belongs to the shared sign-in server, deployed as the `hobopass`
Worker. This Worker binds it as `HOBOPASS` and reads the session from it.

| Name              | Kind            | Purpose                                                                 |
| ----------------- | --------------- | ----------------------------------------------------------------------- |
| `HOBOPASS`        | service binding | Returns the session for a request's cookie.                             |
| `APP_HOOK_SECRET` | secret          | Verifies the deleted-account notice sent to `/api/hobopass/account-deleted`. Without it the route answers 503. |

Set the secret with `wrangler secret put APP_HOOK_SECRET`, using the same value
as the sign-in server.

## Contributing

Read [AGENTS.md](AGENTS.md) and the rule files in [.agents/rules](.agents/rules)
first. They hold the code style, test rules and the parts of the app that must
not break (local data, backup format, the progression engine). Humans and AI
agents follow the same rules.

## License

[GPL-3.0-or-later](LICENSE)
