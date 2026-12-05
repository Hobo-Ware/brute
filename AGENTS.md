# Always-loaded core (small, project-wide)

@.agents/rules/project.md

@.agents/rules/code-principles.md

@.agents/rules/implementation.md

@.agents/rules/testing.md

# Domain rules - load on demand

Domain rules are not auto-imported, to keep the baseline small. Read the
matching file from `.agents/rules/` when the work enters that area (`CLAUDE.md`
holds the routing map):

- `ui.md` - Svelte screens and components, i18n, layout, motion, perf
- `storage.md` - Dexie/IndexedDB, data versions, backup format and migrations
- `worker.md` - the Cloudflare Worker: Hono, the shared sign-in session, Drizzle
  on D1, deploys
- `pwa.md` - service worker, caching, app updates

The product and technical spec is [docs/SPEC.md](docs/SPEC.md). Read the parts
your change touches before writing code.
