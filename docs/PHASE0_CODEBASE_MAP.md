# Phase 0: Codebase map (read before any edit; written for the master-prompt programme)

Baseline (untouched upload, commit `2342b43`): `npm test` 241/241, `tsc --noEmit` clean, `npm run build` OK (10 routes), browser suites phase2/3/4/6/7 all pass, **phase5 has 2 pre-existing failures (V17, V20)** that also fail on the untouched upload.

## 0. The project is NOT a plain static site
Local-first **Next.js 16.4.6 (App Router, Turbopack) + React 19 + strict TypeScript**, Dexie (IndexedDB), Motion, Recharts, Vitest. No backend, no env vars. CSS is hand-written variables (`src/app/styles/*.css`, ~49 KB). Existing art direction: dark "Shadow System / observatory" (ranks E to SSS, gates, shadow army, an original layered-SVG hunter). The master prompt asks for Japanese-manga styling on top of this, so most phases are *extensions* of existing systems, not greenfield.

## 1. File map
| Area | Files | Role |
|---|---|---|
| Pure logic (no React, unit-tested) | `src/lib/engine.ts` | XP ledger `awardXP` (dedupes on sourceType+sourceId), `levelInfo`, `rankFor`, task-quests (create/update/complete/recur) |
| | `timer.ts` | Study timer: timestamp-derived, modes stopwatch/pomodoro/custom, `endSession` (only finisher), `studySummary`, `splitByLocalDay`, categories |
| | `schema.ts` | `AppData` v2, `parseAppData` (defensive), backup format, `buildBackup`/`verifyBackup` |
| | `storage.ts`, `dexieBackend.ts`, `recover.ts` | `DataStore` over `Backend`; quarantine, snapshots, CAS revisions, legacy migration |
| | `settings.ts` | `Settings` + `parseSettings` (clamps/defaults) |
| | `achievements.ts` (47), `attributes.ts`, `activities.ts`, `contrib.ts` (daily records, streaks), `analytics.ts`, `motivation.ts`, `quotes.ts` (37 public-domain), `inbox.ts`, `exports.ts`, `progress.ts`, `progression.ts` (`settle`) | Gamification and stats |
| | `sound.ts` (WebAudio cues, OFF by default), `ambient.ts` (focus drone), `effects.ts`, `visuals.ts`, `hunter.ts` | Presentation helpers |
| State | `src/app/AppProvider.tsx` | One `AppData`; `update(fn)` gets LATEST data; saves immediately (coalesced); BroadcastChannel sync; toasts; level-up overlay; `Pulse` bridge |
| Shell | `Shell.tsx`, `template.tsx`, `layout.tsx` | 8-link nav (desktop top / mobile bottom), `MotionConfig`, toasts, `LevelUpDialog`, `WorldTour` host |
| Routes | `/` (Dashboard), `/study`, `/quests` (**task list**), `/activity`, `/progress`, `/progress/analytics`, `/achievements`, `/inbox`, `/settings` | |
| World layer | `src/app/world/*` (`World`, `Motes` canvas, `GateSigil`, `effectsContext`, `tourContext`, `WorldTour`, `TourInvite`), `components/HunterStage.tsx`, `CharacterCard.tsx` | Atmosphere, hunter, existing 4-chapter tour |
| Safety UI | `RecoveryScreen.tsx`, `ImportPanel.tsx`, `settings/DataPanel.tsx`, `settings/FreshStartPanel.tsx` (new, Phase 1) | |
| Tooling | `scripts/checkpoint.py NN [OUT]`, `scripts/browser-verify/phase1..7.js` (Playwright, run against a production build) | |

## 2. Persistence and storage keys (every one)
- **IndexedDB** (Dexie db defined in `dexieBackend.ts`, schema `version(1)`): tables `main` (single row `id:'main'`, `{rev, savedAt, data}`), `snapshots` (`++id, createdAt, reason`), `quarantine` (`++id, createdAt, source`).
- **localStorage**: only `ascension:v1` (legacy v1 save, read once, copied verbatim to quarantine, never edited or deleted) and `ascension:v1:migrated` (marker). No other keys.
- **BroadcastChannel** `ascension-sync` (cross-tab revision notices).
- Settings, name, avatar (data URL), favourites, `tourDone` all live **inside** `AppData` (`settings`, `name`, `avatar`). There is no separate settings key.
- `AppData` v2: `{schemaVersion, name, avatar, state:{quests,xpLog,completions}, timer:{categories,active,sessions}, activities, achievements, notices, settings, meta}`.
- Session record today: `{id, categoryId, startTime, endTime, activeDuration(sec), mode, notes, xpAwarded, segments:[iso,iso][]}`. The master prompt's `{questId,start,end,durationSec}` is a different shape: Phase 3 must derive it, not replace this (see decision D2).

## 3. Level / XP system
`xpForLevel(L) = round(100 * L^1.5)`; level and total XP are **derived from `xpLog`**, never stored. Ranks: E(1) D(5) C(10) B(20) A(35) S(50) SS(75) SSS(100). Sources: task-quests 15/35/75/150/300 by difficulty, study 1 XP per full active minute (cap 240, +10 focus bonus at 25+ min), activities (capped), achievement bonuses. Level-up UI: `AppProvider.celebrate` -> `LevelUp` state -> `LevelUpDialog` (role=dialog "Level up", "Continue", Esc, focus trap, inert app) + `playCue('level')`.

## 4. Timer logic (invariants that must survive)
Time is never counted; it is recomputed from `startedAt` + pause/resume events + `now`. Midnight splits by local day (`splitByLocalDay`). `endSession` is the only path that records a session and pays XP (idempotent, <60 s = no XP). Only one active session. `startSession` throws on unknown category. `deleteCategory` re-homes sessions to protected `other`.

## 5. Gap analysis: master prompt vs. what exists
| Prompt item | Today | Work |
|---|---|---|
| 3.0 personal data | Real passport-style photo as default portrait, seeded exam subjects, a real-looking first name in fixtures | **Done in Phase 1** |
| 3.1 welcome + voiced tour | 4-chapter scrolling "world tour" (decorative, no spotlight, no voice, no Tap-to-Begin) | New welcome gate + spotlight tour + manga caption + Web Speech; keep existing tour as an option |
| 3.2 click sounds | `sound.ts` cue-only, notice-driven | New delegated SFX engine + ink-burst |
| 3.3 motion layer | Motes canvas, Motion transitions, CSS | Add clip-path reveals, parallax, tilt, cursor trail (reduced-motion safe) |
| 3.4 sci-fi quotes | 37 historical quotes, favourites, quote of day | Add 60+ original quotes, categories, shuffle glitch, copy |
| 3.5 time-of-day greeting | none | New (needs name from onboarding) |
| 3.6 level-up | Good 1-screen dialog (rays, sparks, rank), single cue | Extend: impact frames, layered synth, voice line, milestones, skip after 1.5 s |
| 3.7 Quests (study subjects) | Study "categories" + a **different** thing already called Quests | **Naming collision, decision D1** |
| 3.8 onboarding / goal / colors / gate / summary | Name editable in dashboard; goal = `dailyGoalMinutes` (min); heatmap uses study-time levels, not goal colors | New onboarding, goal history, goal-relative colors, `/summary` |
| 3.9 hero evolution | `HunterStage` states + rank-coloured frame | Layer per-level SVG upgrades |
| 3.10 extras | Already: streaks, achievements (47), pomodoro, focus mode + drone, export/import, reduced-motion, toasts | Themes, shortcuts overlay, PWA, loading screen, empty states, weekly recap |

## 6. Risks and constraints
1. **Browser contracts in tests**: exactly one nav landmark with **eight** links; `#start/#new/#log`; level-up dialog name/button; `.hero`/`.lvl`/`.avatar.framed[data-rank]`; chart table alternatives. A `/summary` nav link would make it nine (decision D3).
2. **Speech/audio can't be machine-verified**: headless Chromium has no voices and no audio output. Voice paths get captions + unit-tested logic; real playback needs a human on a real browser.
3. **XP integrity**: switching quests mid-session must not change how XP is paid (floor minutes + 25-min bonus), or sessions would be farmed by splitting (decision D2).
4. **Genre echo**: "Hunter / Gates / Shadow Army / E to SSS ranks" is generic genre vocabulary and the hunter art is original SVG, but keep new manga art, names and lines original (prompt rule 8).
5. **Pre-existing failing checks**: phase5 V17 and V20 (see KNOWN_ISSUES).
6. **Size of the programme**: 8 phases, each needs build + browser verification; checkpoint after every phase.

## 7. Decisions needed from the owner (defaults stated; I proceed on the default if not told otherwise)
- **D1 "Quests" naming.** `/quests` already means *to-do tasks with difficulty/XP/recurrence*. The prompt wants study subjects to be called "Quests". **Default:** study subjects become **Quests** (timer selector + new Quests section); the existing to-do page keeps its route, data and code but its *label* becomes **Missions** (labels only; no function or key renamed).
- **D2 Mid-session switching.** **Default:** record the switch inside the same session (`switches:[{at, categoryId}]`, optional field) and attribute time per quest from the segments; XP is still computed once on the whole session, so no farming and no rounding loss.
- **D3 Summary nav.** **Default:** the Summary page is reached from the dashboard and the level-5 gate (and Settings), not as a ninth permanent nav link; the nav contract stays at eight.
