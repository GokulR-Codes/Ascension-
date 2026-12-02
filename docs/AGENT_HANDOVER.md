# ASCENSION: agent handover (READ FIRST)

## 0. Programme context (supersedes the older "Current state" below for scheduling; the older text is still accurate about the code)
> **OWNER RULE, READ BEFORE ANYTHING ELSE: VOICE-OVER IS MANDATORY AND NEVER OPTIONAL: `docs/VOICE_POLICY.md`.** No voice toggle, no captions-only mode, voice cannot be muted below a 35% floor, and a bundled fallback voice guarantees sound on browsers without Web Speech.
> **READ `docs/CONTINUE_HERE.md` and `docs/REMAINING_WORK.md` FIRST: Checkpoint 23 has Phase 7 complete and Phase 8 is next.**

**What this is:** a local-first gamified study tracker (Next.js 16 + React 19 + TS + Dexie + Motion + Vitest). The owner's master prompt is being applied in phases. Phases 0–7 have completed their scripted gates; see `REMAINING_WORK.md` for open follow-ups and Phase 8.
**Read in this order:** `docs/CONTINUE_HERE.md` -> `docs/REMAINING_WORK.md` -> `docs/VOICE_POLICY.md` -> `docs/CHANGELOG.md` -> `docs/KNOWN_ISSUES.md`.
**Checkpoint 23 gates:** `npm test` 340/340 (26 files), `npm run typecheck` clean, `npm run build` successful (12 routes), and `phase7-quotes.js` 12/12 (`REDUCED_MOTION=1`, system Chromium). Reviewed Phase 7 captures are under `docs/screenshots/phase7-quotes-*.png`.
**Non-negotiables:** mandatory voice (`VOICE_POLICY.md`); preserve functions, data structures, storage keys, XP and timer contracts; non-destructive migration; build + tests + browser check at every phase; accessibility and reduced-motion support; visible caption with every voiced line; no autoplay.
**Commands (Node 20+):** `npm ci` · `npm test` · `npm run typecheck` · `npm run build` · `npm start` (port 3000). Stop the previous `next start` process before rebuilding/restarting; do not use `pkill -f next-server` from a shell command that also contains the matching pattern.
**Browser checks:** see `scripts/browser-verify/README.md`; run one script at a time against a fresh build. Use `REDUCED_MOTION=1` for low-core scripts that do not test animation behavior; do not use it for `phase5.js`, which checks both animated and reduced-motion states. Use `AUTO_ONBOARD=1` only for legacy suites that need the onboarding prelude.
**Checkpoint:** `python3 scripts/checkpoint.py NN ../ASCENSION_BACKUPS` from the project root verifies the ZIP, required files, secret scan and freshness. Next number: 24. **Restore:** unzip `ASCENSION_LATEST.zip` (top folder `ascension/`), `npm ci`, then run the gates.
**Open checks:** human audio/listening check and unrelated low-core browser timing cases are listed in `KNOWN_ISSUES.md`; do not claim them passed unless rerun. Phase 5 V17/V20 passed in Checkpoint 21.

---

# ASCENSION — UI redesign handover

## Current state
This ZIP-based project is a Next.js 16.4.6/React 19 local-first study tracker with strict TypeScript, Dexie persistence, Motion, Recharts, and Vitest. There is no Git metadata in this extracted workspace. The redesigned dashboard is implemented in `src/app/page.tsx`, `src/app/components/CharacterCard.tsx`, and the appended observatory treatment in `src/app/styles/pages.css`.

The dashboard makes the local-day focus total the lead metric using the existing `studySummary()` timestamp calculation. An active session is separately labeled and uses `activeMs()`; all start/resume links retain their prior destinations. Profile photo, character name, rank, exact level XP and total XP remain record-derived. Existing sorted open-quest ordering and streak derivation supply the scene-foot links. The local poster is immediate; the 208 KB loop loads lazily and pauses offscreen, on hidden tabs, with reduced motion, minimal effects, or browser save-data. The visible button pauses it. The sound toggle writes the existing opt-in preference; new-user sound remains off.

## Preservation rules
Do not alter XP awards/deduplication, quest recurrence, timestamp-derived study time, `endSession`, sub-60-second handling, storage/migration/lock recovery, snapshots/import/export, legacy key, wrappers, or functional updates. Keep one eight-link nav; `#start`, `#new`, and `#log`; `.hero` with inline rank accent and exactly one `.muted` containing total XP; `.lvl` as `Lv N`; `.avatar.framed[data-rank]`; character-name input; chart table alternatives; and the accessible level-up dialog/Continue behavior.

## Commands (Windows PowerShell)
```powershell
cd .\ascension
npm install
npm run typecheck
npm test
npm run build
npm start
```
Open `http://localhost:3000`. For browser checks, in another PowerShell window run one process at a time after `npm run build` and `npm start`: `node scripts/browser-verify/phase2.js` through `phase7.js`; run phase 1 with `sh scripts/browser-verify/run-phase1.sh` in an environment with sh. See `scripts/browser-verify/README.md` for all details.

## Verification performed
**Current at Checkpoint 23:** `npm test` passed, 26 files / 340 tests; `npm run typecheck` clean; `npm run build` successful; `scripts/browser-verify/phase7-quotes.js` passed 12/12. Reviewed captures: `docs/screenshots/phase7-quotes-*.png`. Earlier checkpoint evidence below this handover is historical.

## Media inventory and origin
Original, project-specific AI-generated observatory artwork (desktop 2816×1584 PNG, 5.5 MiB; mobile 1584×2816 PNG, 5.7 MiB) is in `public/observatory-desktop.png` and `public/observatory-mobile.png`. Deterministic WebP derivatives are 252 KiB and 304 KiB. `public/observatory-loop.mp4` is a locally rendered 7-second H.264 1280×720 loop, about 208 KiB; poster `observatory-loop-poster.webp` is 64 KiB. `public/rank-insert.mp4` is a separate locally rendered 2.83-second H.264 1280×720 insert, about 168 KiB; poster `rank-insert-poster.webp` is 56 KiB. No remote video or borrowed anime footage. Render reproducibly with `python3 scripts/render-cinematic-assets.py` (requires Pillow and FFmpeg). The insert/poster are delivered assets; only the establishing loop is wired into the dashboard at present.

## Outstanding
Human listening to Web Speech/eSpeak and real-device/screen-reader checks remain open; unrelated low-core browser timings and remaining Phase 3 follow-ups are listed in `KNOWN_ISSUES.md` and `REMAINING_WORK.md`. Phase 5 rank celebration, Phase 6 Archive gate/Summary, and Phase 7 quote archive/motion are verified; see the current Checkpoint 23 evidence above. Browser narration checks use mocked speech; real audio still needs human listening. The final acceptance and 360 px mobile check remain in Phase 8.
