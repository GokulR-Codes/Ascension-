# Project architecture

Local-first Next.js 16 (app router, Turbopack) + React 19 + TypeScript app. No backend. All data lives in the browser (IndexedDB via Dexie).

## Layers
1. **Pure logic, `src/lib/`** (no React, no storage, unit-tested with Vitest):
   `engine.ts` (XP ledger, levels, ranks, quests) · `timer.ts` (study timer, categories, stats) · `dates.ts` (local day keys) ·
   `schema.ts` (AppData v2, `parseAppData`, backup file format) · `settings.ts` · `activities.ts` · `recover.ts` (salvage of damaged JSON) ·
   `storage.ts` (`DataStore` + `Backend` interface + `MemoryBackend`) · `dexieBackend.ts` (IndexedDB implementation) · `progress.ts` (what changed between two states) · `visuals.ts` (rank colours, reduced-motion mapping, spark layout) · `quotes.ts` · `analytics.ts` (derived from `contrib.buildDaily`) · `exports.ts` (CSV/JSON, formula-injection-safe) · `inbox.ts` · `sound.ts` · `effects.ts` (effects tier, particle budget) · `hunter.ts` (hunter state, event pulse) · `ambient.ts` (focus ring, generated drone).
2. **State, `src/app/AppProvider.tsx`**: loads through `DataStore`, owns the one `AppData` object, `update(fn)` (fn gets the LATEST data), saves immediately
   (coalescing), cross-tab sync via BroadcastChannel, toasts, level-up overlay. If load finds unreadable data it renders `RecoveryScreen` instead of the app.
3. **UI, `src/app/**`**: route pages (`/`, `/study`, `/quests`, `/activity`, `/progress`, `/progress/analytics`, `/achievements`, `/inbox`, `/settings`) using `useApp()`. `Shell.tsx` = nav (top bar / mobile bottom bar), `MotionConfig`, toasts; `components/LevelUpDialog.tsx`, `components/CharacterCard.tsx`; `template.tsx` = page transition.
4. **Design + world layer**: `src/app/styles/{tokens,base,world,components,pages}.css` (semantic tokens, rank themes); `src/app/world/` (`World`, `Motes` canvas, `GateSigil`, `effectsContext`, `tourContext`, `WorldTour`, `TourInvite`); `components/HunterStage.tsx`, `PageHead.tsx`, `QuickActions.tsx`. `AppProvider.commit` builds a `Pulse` (committed local changes only, deduped by ledger tx id, cleared after 3.2 s) that drives the hunter and surge states; `<html>` carries `data-rank`, `data-fx`, `data-focus`, `data-surge`.

## Data model (`AppData`, schemaVersion 2)
`{ name, avatar, state: { quests, xpLog, completions }, timer: { categories, active, sessions }, activities, achievements, notices, settings, meta }`
Totals (XP, level) are derived from `xpLog`; never stored. All XP goes through `awardXP()` which dedupes on (sourceType, sourceId).

## Storage safety rules (enforced in `storage.ts`, tested)
- Unreadable data is never overwritten: it is copied to the `quarantine` table, the app enters recovery and `save()` is refused until the user acts.
- Legacy `localStorage["ascension:v1"]` is copied verbatim to quarantine, migrated, verified by read-back, and NEVER edited or deleted.
- `replaceAll()` (import / restore / recovery / reset) snapshots current data first and verifies after writing.
- Writes are compare-and-set on a revision number (`putMain(expectedRev)`); a stale tab gets a conflict and reloads.
- Dexie tables: `main` (one row `id:'main'`), `snapshots`, `quarantine`.

## Backup file
`{ format:'ascension-backup', formatVersion:1, schemaVersion, exportedAt, counts, checksum:'sha256:...', data }`. Import validates structure, checksum and
record-by-record; bad records are counted and shown, never silently dropped.
