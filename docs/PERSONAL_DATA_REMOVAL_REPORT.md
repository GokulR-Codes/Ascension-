# Personal Data Removal Report (master prompt, section 3.0)

Scope searched: all source (`src/`), tests, CSS, JSON, Markdown, scripts, `public/` assets, storage defaults, README/plan/TODO/docs, and the full git baseline. Method: filename/binary review of every asset (images were opened and looked at), case-insensitive grep for the previous owner's subject names, the exam name, person-like names, e-mail/URL/phone patterns, and the seeded defaults in `defaultTimerState`/`emptyAppData`/`defaultSettings`.

## What was found and removed
| # | Item | Where | Action |
|---|---|---|---|
| 1 | **A real photograph of a person** (518x780 passport-style JPEG) used as the default portrait for every new user | `public/avatar-default.jpg`, referenced by `src/app/components/CharacterCard.tsx` | **Deleted.** Replaced by an original neutral silhouette `public/avatar-default.svg`; the reference now points to it. The old URL returns 404 (verified in a browser). |
| 2 | Description of that person's appearance ("based on the reference photo: young man... mustache...") | `docs/AVATAR_PROMPT.md` | Rewritten as a neutral prompt for an original character. |
| 3 | Seeded personal study subjects: *GATE Preparation, Programming, Mathematics, AI, ML, Data Science, Project Development, Reading* | `DEFAULT_CATEGORIES` in `src/lib/timer.ts` | Fresh installs now ship **only the protected "Other" fallback**. |
| 4 | Hard-coded default subject selection `'gate'` | `src/app/study/StudyPanel.tsx` | Now empty, so it falls through to the first saved subject (existing users keep their first subject; new installs get "Other"). |
| 5 | A real-looking first name used as test data (`Arjun`) | `src/lib/testkit.ts`, `settings.test.ts`, `storage.test.ts`, `scripts/browser-verify/phase1.js` | Replaced with `Tester`. |
| 6 | Exam name and subject strings in fixtures, tests, comments and scripts ("GATE", "GATE Preparation", "Solve 5 GATE problems", category id `gate`) | tests, `fixtures.ts`, `testkit.ts`, `scripts/browser-verify/phase1/3/6.js` | Neutralised (`Mathematics`, `math`, "practice problems"). Tests now bring their own neutral categories (`TEST_CATEGORIES`). |
| 7 | "A daily GATE study tracker" brand line | `plan.md` | Neutral wording. |
| 8 | Dead reference to the removed photo | `scripts/checkpoint.py` | Removed (behaviour identical: it was `... and False`). |

## Checked and intentionally left (not personal)
- Default display name `Hunter` and test name `Tester`: generic placeholders. Onboarding (Phase 4) will require a real name.
- `public/observatory-*.png/webp/mp4`, `rank-insert.*`: original AI-generated scenery, no people (see AGENT_HANDOVER media inventory).
- `public/manus-routes.json`: a route list left by an earlier tool; no personal content. Safe to delete if you like (nothing references it).
- Quotes (historical authors, public domain), achievements, activity kinds: generic.
- `dailyGoalMinutes` default 60: a neutral default, not a personal target. No hard-coded stats, hours, goals or saved progress exist anywhere in the code. There is **no seeded progress data**; a fresh install starts empty (verified).

## Existing users' saved data (not deleted)
Browsers that already hold a profile keep every subject, session and portrait: nothing is removed on load (verified: a saved profile with a `GATE Preparation` subject still lists it). Instead **Settings -> Fresh start** offers *Reset to fresh start*: a typed-confirmation (`START FRESH`) flow through the existing `replaceAll(..., 'reset')` path, which **snapshots the current data first** (restorable under Data safety -> Snapshots).

## What I cannot remove for you
- The photo is still inside **your original upload ZIP** and any earlier `ASCENSION_CHECKPOINT_*.zip` you keep elsewhere. Do not redistribute those. The new archives contain no copy of it.
- The photo remains in **git history only inside this session's scratch repository** (`.git` is excluded from every archive).
- Anything already saved inside a user's own browser (IndexedDB) is theirs; use *Fresh start* there.

## Every file and line changed in this phase (from `git diff`, new-file line numbers)
| File | Lines |
|---|---|
| `docs/AVATAR_PROMPT.md` | 1-3 |
| `plan.md` | 17 |
| `public/avatar-default.jpg` | file added/deleted |
| `public/avatar-default.svg` | 1-14 |
| `scripts/browser-verify/phase1.js` | 8, 10-12, 33, 88, 120 |
| `scripts/browser-verify/phase3.js` | 12-13, 16, 49 |
| `scripts/browser-verify/phase6.js` | 9, 11, 19, 89 |
| `scripts/checkpoint.py` | 41 |
| `src/app/components/CharacterCard.tsx` | 42 |
| `src/app/settings/DataPanel.tsx` | 15-16 |
| `src/app/settings/FreshStartPanel.tsx` | 1-41 |
| `src/app/settings/page.tsx` | 3, 6 |
| `src/app/study/StudyPanel.tsx` | 38 |
| `src/lib/achievements.test.ts` | 50 |
| `src/lib/analytics.test.ts` | 9, 11, 27, 32 |
| `src/lib/contrib.test.ts` | 8, 13, 44, 49 |
| `src/lib/engine.test.ts` | 16 |
| `src/lib/fixtures.ts` | 8, 15, 17-20 |
| `src/lib/hunter.test.ts` | 5 |
| `src/lib/progress.test.ts` | 6, 27 |
| `src/lib/settings.test.ts` | 26, 28 |
| `src/lib/storage.test.ts` | 34 |
| `src/lib/testkit.ts` | 3, 6-8, 14, 17-18, 25 |
| `src/lib/timer.test.ts` | 6, 8, 16, 18, 94-96, 308-315 |
| `src/lib/timer.ts` | 27-31, 33 |

Verification: `npm test` 242/242 (241 original, 1 obsolete "nine defaults" test replaced by 2 tests that assert the new fresh-install and existing-save-preserved behaviour), `tsc --noEmit` clean, production build OK, browser checks 13/13 (fresh install, existing-user preservation, Fresh start flow incl. snapshot), existing browser suites phase2/3/4/6/7 pass fully, phase5 unchanged from baseline (2 pre-existing failures).
