# ASCENSION UI Redesign Plan

## Product and architecture

Redesign the current Next.js App Router application in place. Keep it local-first and preserve React 19, TypeScript, Dexie/IndexedDB, Motion, Recharts, CSS variables, and the existing world-tour flow. No account, API key, backend, second animation framework, or new reward logic is needed. Keep the existing source of truth in `src/lib/`, persistence in `AppProvider`/`DataStore`, and current route modules under `src/app/`.

## Design

- **Design Movement:** Cinematic game-interface art direction, restrained to an observatory before dawn.
- **Core Principles:** Daily focus time leads; one primary action; handmade materials; decorative motion yields to work.
- **Color Philosophy:** Obsidian and slate hold the background. Aged brass and warm ivory establish the observatory. The live rank token supplies the sole changing accent; reserve the brightest opening or highlight for the action or earned milestone.
- **Layout Paradigm:** A wide, shallow hero scene with left-aligned live time and action, the existing hunter/identity on the right, and quest/streak as ruled foot-of-scene readouts; open ledger sections follow beneath.
- **Signature Elements:** Broken brass instrument arc, engraved horizontal rules, rank-colored fine-line seal marks shared by XP progress and records.
- **Interaction Philosophy:** Plain labels, anchored controls, immediate response, keyboard focus equal to pointer hover, no decorative movement under reading or data entry.
- **Animation:** Retain Motion; add a local 7-second compressed observatory loop and a 2.8-second rank insert. Load the poster first, defer video until visible, obey existing effects/reduced-motion preferences, and expose a pause control. Reduced-motion/minimal modes remain polished stills. Rank presentation uses the existing Level Up dialog and Continue action.
- **Typography System:** Existing self-hosted Cinzel for brief identity/milestone moments, Inter for control/body text, tabular numerals for time/XP.
- **Brand Essence:** A daily study tracker that turns recorded effort into clear progression; focused, deliberate, enduring.
- **Brand Voice:** Clear and compact. Examples: “Today's focus” and “Start focus session”.
- **Wordmark & Logo:** Preserve the current ASCENSION mark; refine its brass rule and diamond treatment only if needed.
- **Signature Brand Color:** Existing rank accent (`--rk`), with aged brass as a stable material color.

## Implementation structure

- `src/app/components/CharacterCard.tsx` and a small scene component: dashboard composition, accurate daily/live time, identity, controls, rank-aware values.
- `src/app/page.tsx`: next open quest, streak, contribution/activity readout, attributes, history, and notices based on existing records and destinations.
- `src/app/styles/tokens.css` plus new `src/app/styles/observatory.css`: shared palette, type, ruled layouts, responsive behavior and route-wide materials without replacing existing selectors.
- `src/app/components/LevelUpDialog.tsx`: reuse the current accessible dialog/Continue contract, with rank insert behind live text.
- `src/app/Shell.tsx`, settings, Study, Quests, Activity, Progress/Analytics, Achievements, Inbox: update presentation only; retain links, labels, actions, exports, keyboard handling, and data semantics.
- `public/`: original generated desktop/mobile posters, optimized poster derivatives, and local compressed MP4 clips.
- `docs/REDESIGN_HANDOVER.md`: Windows PowerShell run commands, asset inventory/origin/sizes, media replacement and sound/motion settings.

## Preservation rules

Keep all XP in `awardXP()`, derive totals from `xpLog`, preserve source deduplication, quest recurrence, attributes, streaks and `settle()`. Keep stored-timestamp time derivation, `endSession` as the only finish path and the under-60-second rule. Preserve saves, migration, lock handling, snapshots, recovery, import/export, legacy key, current action wrappers, and functional updates. Keep the one navigation landmark with eight links, quick-action hashes `#start`, `#new`, `#log`, rank/hero semantics, exactly one `.muted` inside `.hero`, `.lvl` text `Lv N`, `.avatar.framed[data-rank]`, the accessible Level up dialog/Continue action, tables for charts, and all existing selectors and labels.
