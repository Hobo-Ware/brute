# brute

A fun, colorful gym tracker. Plan your week, build routines as cards, snap
exercises into supersets, press a very satisfying DONE button, and see what to
lift next time.

> **Status:** v1 is live at [brute.hoboware.dev](https://brute.hoboware.dev).
> The spec is in [docs/SPEC.md](docs/SPEC.md).

## What it does

- Show one week at a glance, with your workouts as colorful pills you can drag
- Build routines by dragging cards, including supersets
- Track sets per leg or per arm, timed holds and cardio
- Suggest your next weight or reps from what you lifted and how hard it felt
- Keep a simple body diary on the Me tab: phases with calorie targets, daily weight and calories, measurements and a phase timeline
- Work offline, with your data kept on your own phone, and optionally back it up with a passkey

## Run it

```sh
bun install
bun run dev
```

The full check before every push:

```sh
bun run lint && bun run check && bun run test && bun run build && bun run test:e2e
```

## License

[GPL-3.0-or-later](LICENSE)
