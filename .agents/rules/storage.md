---
trigger: model_decision
globs: 'src/lib/{storage,cloud}/**'
description: 'Local-first data in Dexie, data and backup versions, migrations and the encrypted cloud backup.'
applyTo: 'src/lib/{storage,cloud}/**'
---

# Storage and Backup

## Local data is the user's only copy

Data lives in IndexedDB on the phone (Dexie database `brute`,
`src/lib/storage/db.ts`). Most users never turn on cloud backup, so a broken
upgrade loses their history for good.

- A schema change adds a new Dexie version (bump `DATA_VERSION`). Never edit an
  existing version. Phones on any older version must open with their data
  intact.
- Test the upgrade from the previous version with real-shaped fake data
  (`fake-indexeddb` in Vitest).
- On-device storage belongs to one web address. Never change the app's origin.

## Backup format

- The backup is versioned JSON (`BACKUP_VERSION` in
  `src/lib/storage/backup.ts`). Any format change bumps the version and adds a
  migration step from the previous version, or older files fail to restore.
- Migrations are pure functions: old JSON in, new JSON out. Each has a test.
- Cloud backup uploads the same JSON, so a format change covers both.

## Cloud backup

- Opt-in only. Sign-in is the shared sign-in server's, not the app's.
- The key comes from a PRF assertion the app runs itself on the shared sign-in's
  passkey (`rpId` `hoboware.dev`, `src/lib/cloud/hobopassKey.ts`). PRF output
  goes through HKDF to a non-extractable AES-GCM key kept in IndexedDB; data is
  gzipped, then encrypted. Without PRF the app falls back to a plain gzip copy.
- A key cached from the app's old own passkey keeps working until **Back up
  now** re-seals with the new key and drops it.
- The server caps a backup at 1.5 MB because D1 rows top out near 2 MB. Keep
  the payload compact.
- Uploads are debounced. Tests wait for the upload to settle, never for a fixed
  number of ticks.
