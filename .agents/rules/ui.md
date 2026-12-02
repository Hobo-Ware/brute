---
trigger: model_decision
globs: 'src/{routes,lib/ui,lib/i18n}/**'
description: 'Svelte 5 screens and components, strings, layout stability, motion and performance.'
applyTo: 'src/{routes,lib/ui,lib/i18n}/**'
---

# UI

## Svelte 5

- Runes only: `$state`, `$derived`, `$effect`, `$props`. No legacy stores or
  `export let`.
- Computed values are `$derived`, not a `$state` kept in sync by an `$effect`.
  Reach for `$effect` only for real side effects (DOM, timers, storage).
- Screens stay thin: they read state and call functions from `src/lib/state` or
  pure helpers. Rules about sets, weights and plans do not live in components.
- Keep components single-purpose. A component that grows a second job gets
  split.

## Strings

Every piece of interface text goes through `t()` from `src/lib/i18n`. Add the
key to `en.ts` and `ru.ts` in the same change; the types make a missing Russian
key an error. Plain hyphens only in copy.

## Look

Follow section 2 of the spec: playful, colorful, tactile, soft pop with a light
neo-brutalist edge. It must never look like a spreadsheet. Targets are thumb
sized; the app is used one-handed between sets.

## Layout stability

- No layout shift. Reserve space for anything that appears later (images with
  width and height, fixed-height rows for loading data).
- Folds and collapses that run on navigation happen at once, not after a delay;
  a delayed fold showed up as layout shift on the summary.
- Nothing may overflow its box at 390 px wide, in English or Russian.

## Motion and performance

- Animate only `transform` and `opacity`. Other properties re-run layout or
  paint every frame.
- Use Svelte's built-in transitions and `animate:flip`. Respect
  `prefers-reduced-motion`.
- Do not blanket-declare `will-change`. Promote only the element being dragged,
  and only while it is dragged.
- Touch and wheel listeners are `{ passive: true }` unless they call
  `preventDefault()`. Remove listeners and cancel pending animation frames on
  teardown.
- Coalesce scroll and resize work into one `requestAnimationFrame` per frame.
  Do not throttle `pointermove`; browsers already coalesce it.
- Do not micro-optimize cold paths. A perf change needs a before and after
  number in its commit body.
