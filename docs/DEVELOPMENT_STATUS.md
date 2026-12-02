# Development status: Checkpoint 23 (Phase 7 complete; Phase 8 next)
> **Checkpoint 23:** Phase 7 motion/quote milestone verified; 340/340 unit tests (26 files), TypeScript clean, build successful (12 routes), Phase 7 quote browser suite 12/12. Evidence and remaining work are recorded in `CHANGELOG.md` and `REMAINING_WORK.md`.
> **START WITH `docs/CONTINUE_HERE.md` and `docs/REMAINING_WORK.md`: exact stopping point and remaining programme.** Known weak-sandbox browser limits and the human listening follow-up remain in `KNOWN_ISSUES.md`.
"Complete" = implemented AND tested (never merely "UI exists"). Unit tests: `npm test`. Browser: `scripts/browser-verify/` (manual; needs a running build).

| Feature | Status | Completion | Evidence |
|---|---|---|---|
| Project setup | Complete | 100% | install, test, typecheck, build pass |
| Persistence (Dexie behind Backend interface) | Complete | 100% | unit x2 backends + browser |
| Migration / corruption recovery / export / import / snapshots | Complete | 100% | unit + browser phase1 (44 checks) |
| Dashboard | Complete | 100% | character card, nudges, quote, attributes, XP history; browser phase4/5/6 |
| Character integration | Partial | 75% | photo upload + rank-coloured frame; original layered-SVG hunter stage (idle/focus/xp/quest/achievement/level/rank), compact/hidden modes. Not a licensed or copied character; real portrait art must still be supplied (docs/AVATAR_PROMPT.md) |
| XP engine / Level progression | Complete | 100% | engine tests |
| Study timer (logic + UI at /study) | Complete | 100% | 40 unit tests; UI end-to-end covered by phase2 P35 |
| Quest system (add/edit/delete, deadlines, priorities, recurring, anti-farming) | Complete | 100% | 24 unit tests + browser phase2 (39 checks) |
| Activity tracker (manual logging, caps, dedupe, edit/delete) | Complete | 100% | unit + browser phase2 |
| Contribution graph / streaks | Complete | 100% | 22 unit tests (contrib.test.ts) + browser phase3 (28 checks) |
| Achievements (47, tiers, hidden, bonus XP, gallery at /achievements) | Complete | 100% | 22 unit tests + browser phase4 (24 checks) |
| Attributes (5, derived from records, dashboard panel) | Complete | 100% | 11 unit tests + browser phase4 |
| Motivational triggers (dashboard nudges) | Complete | 100% | 11 unit tests + browser phase4 |
| Quote library | Complete | 100% | 7 unit tests + `phase7-quotes.js` 12/12; 97 quotes, filters/favourites/copy/share and 360 px checks |
| Analytics | Complete | 100% | 8 unit tests + browser phase6 (numbers compared with an independent calculation, 5 charts, table views) |
| Notifications | Complete | 100% | toasts honour settings; inbox screen, unread badge, mark/delete/clear; 6 unit tests + browser phase6 |
| Animations | Complete | 100% | Motion: level-up cinematic, XP bar, toasts, page + dashboard transitions; reduced-motion switch (system/on/off) tested in browser phase5 for both CSS and Motion (V17-V20, V28-V30) |
| Settings | Complete | 100% | full form for every Settings field, persisted + clamped; browser phase6. Audio output itself is not machine-verifiable (cue logic is unit tested) |
| Streaks (current, longest, active days, at-risk grace) | Complete | 100% | unit + browser phase3 |
| Responsive navigation | Complete | 100% | desktop top bar + mobile bottom bar, browser phase5 |
| Exports (CSV/JSON tables) | Complete | 100% | 15 unit tests (formula injection) + browser phase6 downloads |
| Design system (tokens, rank themes, self-hosted fonts) | Complete | 100% | `src/app/styles/*`; all browser phases |
| World layer (atmosphere, mana motes, pointer light, rank/focus/surge states) | Complete | 95% | phase7 R1-R2, R16-R17, R30-R31. Particle frame-rate on real low-end phones not measured |
| Hunter stage + event-to-animation bridge | Complete | 95% | 8 unit tests (hunter.test.ts) + phase7 R3, R18-R23 |
| Focus ritual + focus mode + ambient drone | Complete | 90% | phase7 R24-R28. Audio output itself is not machine-verifiable |
| Skippable world tour (4 chapters) | Complete | 95% | phase7 R8-R15 (focus trap, inert, Esc, remembered, replay) |
| Effects / character settings, reduced motion | Complete | 100% | settings + effects unit tests, phase7 R16-R19, R30-R31 |
| Mobile layout of all routes | Complete | 95% | phase7 R32-R34 (no overflow at 390 px); screenshots reviewed for dashboard, study, quests, achievements |
| Testing | Partial | 88% | 340 unit tests (26 files); latest Phase 7 quote browser suite 12/12. No component tests (no jsdom); real-device/audio checks remain |

## Gates at Checkpoint 14
`npm test` 241/241 · `tsc --noEmit` clean · `npm run build` ok (Next 16.4.6, 9 static routes) · browser phase1 45/45 (AB 20, C 11, D 5, E 7, F 2), phase2 39/39, phase3 28/28, phase4 24/24, phase5 40/40, phase6 51/51, phase7 43/43, no console errors.

## Not verified (be honest)
- Real-device performance and battery; real screen readers (only roles/names/focus are scripted); audio output; the "Project Pharos" page named in the brief was never supplied, so nothing was cloned or compared against it.

## Master-prompt programme tracker (manga redesign: see `PHASE0_CODEBASE_MAP.md`)
Checkpoint numbering continues the project's own sequence (the master prompt's "01 to 10" list predates it): **15 = Phase 0+1**, 16 = Phase 2, and so on.

| Phase | Scope | Status | Completion | Evidence |
|---|---|---|---|---|
| 0 Recon | Map, baseline, backup | Complete | 100% | `docs/PHASE0_CODEBASE_MAP.md`; baseline gates recorded |
| 1 Personal-data cleanup (3.0) | Photo, seeded subjects, names, Fresh start | Complete | 100% | `docs/PERSONAL_DATA_REMOVAL_REPORT.md`; 242 unit tests; 13/13 new browser checks |
| 2 Foundations | audio engine, speech, caption window, settings store, delegated click SFX | Complete (automated) | 95% | unit + tsc + build + browser `phase9-foundations.js` **27/27**. Not claimed 100%: real audio/voices never heard by a human |
| Voice-over (MANDATORY, owner rule `docs/VOICE_POLICY.md`) | no off switch; mute/master cannot silence it (35% floor); Web Speech -> bundled eSpeak failover; tap-to-hear prompt; failure alert + retry | Complete (automated) | 90% | unit (failover, real-asset WAV synthesis) + browser `phase11-voice.js` **10/10** incl. real zero-voice Chromium. Not 100%: a human must listen; fallback voice is robotic; GPL note |
| 3 Quests + timer (3.7) | subjects become Quests, General, per-quest totals, migration | Partial | 85% | D1 Missions relabel, per-quest day-detail attribution, and switch toast are in Checkpoint 19; engine/unit and `phase10-quests.js` 22/22. Open: optional DST/midnight browser check, weekly bar, real-device check (see `REMAINING_WORK.md` §4) |
| 4 Onboarding, goal, colours, tour (3.1, 3.5, 3.8.1-4) | required name, optional cropped portrait, historical goals, goal-relative heatmap, voiced greeting and spotlight guide | Complete (automated) | 100% | Checkpoint 20: unit + typecheck + build; `phase12-onboarding.js` 32/32, `phase8-personal-data.js` 13/13; reviewed 1280×900 and 390×844 screenshots. Human listening remains open under voice follow-up |
| 5 Level-up + hero evolution (3.6, 3.9) | cinematic, milestone celebrations, persistent evolution titles | Complete (automated) | 95% | Checkpoint 21: `phase5.js` 47/47, 334 unit tests, typecheck/build; reviewed desktop/mobile screenshots. Human audio listening remains open |
| 6 Level-5 gate + Summary (3.8.5) | 22 | Complete (automated) | 95% | `phase6-summary.js` 14/14; human audio listening remains |
| 7 Motion layer + quotes (3.3, 3.4) | shared reveals/offscreen pause, count-up, quote archive with 60 originals | Complete (automated core) | 95% | Checkpoint 23: 340 unit tests, typecheck/build; `phase7-quotes.js` 12/12; reviewed desktop/360 px captures. Legacy particle check R17 and real devices remain open |
| 8 Extras, a11y, perf (3.10) | | Pending | 0% | |
Programme progress: **Phases 0–7 have completed their scripted gates; Phase 8 feature work is implemented; its final acceptance gates remain open.** See `docs/REMAINING_WORK.md` for the authoritative scope and open follow-ups.

## Gates at Checkpoint 23 (verified)
`npm test` **340/340** (26 files) · `npm run typecheck` clean · `npm run build` successful (12 routes) · `scripts/browser-verify/phase7-quotes.js` **12/12** (`REDUCED_MOTION=1`, system Chromium), including the 97-quote archive, theme and saved filters, shuffle, copy/share status, 360 px layout, reduced motion and zero browser errors. Reviewed captures: `docs/screenshots/phase7-quotes-*.png`. Human listening remains open.

## Gates at Checkpoint 22 (historical)
`npm test` **338/338** (26 files) · TypeScript clean · build successful · Phase 6 Summary browser 14/14; human listening remains open.

## Gates at Checkpoint 21 (historical)
`npm test` **334/334** (25 files) · `npm run typecheck` clean · `npm run build` successful · `scripts/browser-verify/phase5.js` **47/47** (`AUTO_ONBOARD=1`), including timer continuity, level-5 rank/milestone, persistent evolution title, responsive checks, reduced-motion modes, and no browser errors. Reviewed captures: `docs/screenshots/phase5-*.png`.

## Gates at Checkpoint 15
`npm test` 242/242 · `tsc --noEmit` clean · `npm run build` ok (10 routes) · browser: phase2 39/39, phase3 28/28, phase4 24/24, phase6 51/51, phase7 43/43, phase5 38/40 (**V17, V20 fail identically on the untouched upload**), new Phase-1 script 13/13 (kept at `scripts/browser-verify/phase8-personal-data.js`). Phase 1 data-safety script (`run-phase1.sh`) was not re-run (needs `sh` multi-process harness); its fixtures were only renamed.

## Gates at Checkpoint 17 (verified in-session)
`npm test` **303/303** (23 files; 274 original + 29 new in `src/lib/questswitch.test.ts`) · `tsc --noEmit` clean · `npm run build` ok (Next 16.4.6) · browser: `phase9-foundations.js` **27/27**, `phase10-quests.js` **22/22**, `phase1.js` 20/20, `phase3.js` 28/28, `phase8-personal-data.js` 13/13. `phase2.js` is UNVERIFIED (stalled twice after 8-9 passes on goto/click timeouts, cause unproven). NOT re-run: `phase4.js`, `phase5.js` (38/40 earlier, V17/V20 pre-existing), `phase6.js`, `phase7.js`. Real audio/voices not heard by a human.

**Checkpoint 18 gates:** `npm test` **317/317** (24 files) · `tsc --noEmit` clean · `npm run build` ok · browser `phase11-voice.js` **10/10** (new), `phase9-foundations.js` **27/27**; `phase6.js` 51/51, `phase7.js` 43/43, `phase8-personal-data.js` 13/13, `phase10-quests.js` 22/22, `phase5.js` 38/40 (V17/V20 = known pre-existing). Not re-run: phase1-4. Caught and fixed on the way: the bundled engine registered a window `unload` listener (Chrome console violation, failed phase6 W48); now patched to `pagehide` in `scripts/build-voice-fallback.mjs` with a unit test.
