---
trigger: model_decision
globs: '{src/service-worker/**,src/lib/ui/sw.ts,src/lib/ui/updates.ts}'
description: 'Offline caching and how a new app version reaches phones.'
applyTo: '{src/service-worker/**,src/lib/ui/sw.ts,src/lib/ui/updates.ts}'
---

# PWA and Updates

- The service worker caches the build cache-first and never touches `/api/*`.
- A new version takes over by itself: the service worker calls `skipWaiting()`
  after install. The page reloads once on `controllerchange`, but waits while a
  workout (`/workout`) is open so a set is never lost.
- Do not bring back a page-driven update path (the page sending skip-waiting).
  Phones stayed on old builds under that design.
- The app must work fully offline after the first load. Any new asset the app
  needs offline must be in the build so the service worker caches it.
- An update claim is verified only on a real installed app after a deploy, not
  in a dev server.
