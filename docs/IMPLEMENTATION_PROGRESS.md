# Implementation progress (full table: DEVELOPMENT_STATUS.md)

> **Checkpoint 23 update:** Phase 7 motion/quote milestone is complete by scripted verification. Gates: 340/340 unit tests (26 files), TypeScript clean, production build successful (12 routes), Phase 7 browser 12/12. The detailed stop point is `docs/REMAINING_WORK.md`; next is Phase 8. Known low-core browser limitations and the human listening follow-up remain open.

| Phase | Checkpoint | State |
|---|---|---|
| Phase 1 Data safety | 05 | COMPLETE, verified |
| Phase 2 Productivity | 06 | COMPLETE, verified |
| Phase 3 Contribution engine | 07 | COMPLETE, verified |
| Phase 4 Gamification | 08 | COMPLETE, verified (logic + gallery + dashboard panels). No inbox screen (Phase 6) |
| Phase 5 Visual transformation | 09 | COMPLETE, verified (Motion, responsive nav, level-up dialog, rank frame). Real anime art still must be supplied by the user |
| Phase 6 Final features | 10 | COMPLETE, verified (quotes, analytics, settings UI, inbox, exports, sound cues) |

Checkpoint numbering: 05=Phase 1, 06=Phase 2, 07=Phase 3, 08=Phase 4, 09=Phase 5, 10=Phase 6.

## Shadow System redesign (second project)
| Phase | Checkpoint | State |
|---|---|---|
| Baseline | 11 | ASCENSION_BASELINE_CHECKPOINT_11.zip, untouched |
| A Framework upgrade (Next 16, React 19, TS 5.9) | 12 | COMPLETE, verified |
| B+C Design system, world layer, shell, dashboard command center | 13 | COMPLETE, verified |
| D Restyle study, quests, activity, progress, achievements, inbox, settings | 14 | COMPLETE, verified (phase7 + all legacy scripts) |
| E World tour + event-to-animation bridge | 14 | COMPLETE, verified |
| F Final QA, docs, handover | 14 | COMPLETE for scripted checks; real-device QA remains |

## Master-prompt programme tracker (manga redesign: see `PHASE0_CODEBASE_MAP.md`)
Checkpoint numbering continues the project's own sequence (the master prompt's "01 to 10" list predates it): **15 = Phase 0+1**, 16 = Phase 2, and so on.

| Phase | Scope | Status | Completion | Evidence |
|---|---|---|---|---|
| 0 Recon | Map, baseline, backup | Complete | 100% | `docs/PHASE0_CODEBASE_MAP.md`; baseline gates recorded |
| 1 Personal-data cleanup (3.0) | Photo, seeded subjects, names, Fresh start | Complete | 100% | `docs/PERSONAL_DATA_REMOVAL_REPORT.md`; 242 unit tests; 13/13 new browser checks |
| 2 Foundations | audio engine, speech, caption window, settings store, delegated click SFX | Complete (automated) | 95% | unit + tsc + build + browser `phase9-foundations.js` **27/27**. Not claimed 100%: real audio/voices never heard by a human |
| Voice-over (MANDATORY, owner rule `docs/VOICE_POLICY.md`) | no off switch; mute/master cannot silence it (35% floor); Web Speech -> bundled eSpeak failover; tap-to-hear prompt; failure alert + retry | Complete (automated) | 90% | unit (failover, real-asset WAV synthesis) + browser `phase11-voice.js` **10/10** incl. real zero-voice Chromium. Not 100%: a human must listen; fallback voice is robotic; GPL note |
| 3 Quests + timer (3.7) | subjects become Quests, General, per-quest totals, migration | Partial | 85% | D1 Missions relabel, per-quest day-detail attribution and switch toast are applied; unit and browser `phase10-quests.js` 22/22. Small optional DST/midnight, weekly-bar and real-device checks remain (see `REMAINING_WORK.md` §4) |
| 4 Onboarding, goal, colours, tour (3.1, 3.5, 3.8.1-4) | required name, optional cropped portrait, goal history, heatmap, voiced greeting/tutorial | Complete (automated) | 100% | Checkpoint 20: 325 unit tests, typecheck/build, `phase12-onboarding.js` 32/32, `phase8-personal-data.js` 13/13; desktop/mobile screenshots reviewed |
| 5 Level-up + hero evolution (3.6, 3.9) | cinematic, level-5 milestone, persistent hunter evolution | Complete (automated) | 95% | Checkpoint 21: 334 unit tests, typecheck/build, `phase5.js` 47/47; reviewed desktop/mobile screenshots. Human listening remains open |
| 6 Level-5 gate + Summary (3.8.5) | 22 | Complete (automated) | 95% | `phase6-summary.js` 14/14, 338 tests, build; human audio listening remains |
| 7 Motion layer + quotes (3.3, 3.4) | | Pending | 0% | |
| 8 Extras, a11y, perf (3.10) | | Pending | 0% | |
Programme progress: **Phases 0–7 have completed their scripted gates; Phase 8 feature work is implemented; its final acceptance gates remain open.** See `REMAINING_WORK.md` for the authoritative scope.

## Checkpoint 22 gates
`npm test` **338/338** (26 files) · typecheck clean · build successful · Phase 6 browser 14/14; reviewed `docs/screenshots/phase6-*.png`. Human listening remains open.

## Checkpoint 21 gates (historical)
`npm test` **334/334** (25 files) · `npm run typecheck` clean · `npm run build` successful · Phase 5 browser suite **47/47** (`AUTO_ONBOARD=1`), including timer continuity, accessible level-up dialog, level-5 rank/milestone, persistent evolution title, responsive checks, reduced motion and zero browser errors. Screenshots: `docs/screenshots/phase5-*.png`.
