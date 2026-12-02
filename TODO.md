# ASCENSION UI Redesign — To Do

## Dashboard decision scene
- [ ] On a typical 1366 × 768 laptop, show today's recorded focus time, rank/progress, and the primary study action before scrolling; make them understandable within five seconds without a splash-screen scroll.
- [ ] Make today's recorded focus time the strongest dashboard information, with the date and a short “Today's focus” label; put the existing start or return-to-session action immediately below it.
- [ ] If the app records the current session separately, show elapsed time under its own accurate label. Keep session selection or confirmation steps.
- [ ] Keep the hunter at the right of the scene. Integrate character name, rank emblem, level, exact XP progress, and total XP in one compact identity area; retain photo/display choices and a finished E-rank zero-XP state.
- [ ] At the foot of the scene, show the next open quest using existing ordering and the current streak, each linking to its existing destination. An empty quest slot offers the real creation action. New users see truthful zeros and one clear study action.
- [ ] Below the scene, group recent contributions, attributes, and existing progress around “What did I do?” and “How am I progressing?” Keep quick actions reachable and consolidate redundant prompts without removing any distinct workflow.

## Original local scene media and sound controls
- [ ] Deliver a local compressed 6–10 second establishing loop and its still poster; frame its first and last images for a clean cut. Deliver a separate local 2–3 second rank insert with matching poster, using the same environment. Keep the hero loop under 3 MB where quality permits; do not use remote embeds, borrowed anime footage, broken paths, or placeholder promises.
- [ ] The poster and working controls appear immediately; defer nonessential video. On arrival, the first load is silent. Existing sound setting remains opt-in and discoverable. Mouse movement is silent. Keep text, metrics and controls outside video.
- [ ] Respect minimal effects, reduced motion, data-saving, hidden tabs and offscreen pause. Give users an obvious way to pause decorative motion. Active study time continues from stored timestamps even when decorative media pauses.
- [ ] Reuse the existing audio preference and sound handling: sound starts off for a new user, unlocks after a user gesture, and respects mute immediately. One-shot cues are short; no ticking during study; coalesce simultaneous cues.
- [ ] Add brief asset origin notes and clear places to replace the clips or adjust sound/motion later.

## Carry materials through every route
- [ ] Study: elapsed time stays central, digits have stable width, current session state and every timer control remain legible, and active study is the quietest screen.
- [ ] Quests: readable ledger distinguishes open, completed, and recurring items using type, labels and marks; creation, editing, completion and other actions remain discoverable on touch.
- [ ] Activity: dated field journal aligns timestamps and entries; activity logging stays fast; edit/delete and supported empty states work.
- [ ] Progress and Analytics: existing heatmap/charts remain primary; axes, units, filters, exact values, table alternatives and CSV/JSON exports remain clear; decorative motion stays away from plots while reading.
- [ ] Achievements: existing collection appears as engraved seals; locked, earned and progress states are expressed in text as well as color; a newly earned seal reveals once.
- [ ] Inbox: unread state, time, message and actions scan clearly; read state, nav badge and empty state remain correct.
- [ ] Settings: calm grouped controls retain character, sound, motion/effects, data and recovery options; backup and restore stay distinct.
- [ ] Shared navigation and overlays: desktop/mobile navigation, shortcuts, world tour, dialogs, keyboard behavior and focus restoration remain intact; loading, empty, success, error and storage-locked states use consistent materials.

## Behavioral contracts and delivery
- [ ] All XP remains in `awardXP()`, totals remain derived from `xpLog`, source-based deduplication and quest recurrence remain unchanged, and reopening/deleting/refreshing/replaying a visual never pays XP twice.
- [ ] Study time remains derived from stored timestamps; `endSession` remains the only session-finishing path; sessions under 60 seconds keep existing behavior. Animation callbacks, cursor motion, dashboard time, playback and clicks earn no time or XP.
- [ ] Existing saves, migration, lock handling, snapshots, recovery, import/export, compatibility, legacy storage key, `DataStore`, `replaceAll()`, wrappers and functional updates remain unchanged. Any new presentation preference is defaulted through `parseSettings`.
- [ ] Preserve the browser contracts: one navigation landmark with eight labeled links; `#start`, `#new`, `#log`; rank and hero semantics; accessible “Level up” dialog and “Continue”; chart tables; `.hero` with `--rk`, exactly one `.muted`, `.lvl` text `Lv N`, `.avatar.framed[data-rank]`, Character name, `.fill.sheen::after` animation name `sheen`, Visual effects/Hunter display labels, and `#app-root` inert during the tour.
- [ ] Review the zero-history dashboard, returning profile, active session, dense progress data, earned rank, poster-only mode and layouts near 390 × 844, 1366 × 768 and 1920 × 1080. Check contrast, touch actions and overflow.
- [ ] With a disposable profile, exercise a short non-qualifying and qualifying session, reload while running, complete/reopen a quest, verify time/XP rules, confirm a rank celebrates once and revisit stays quiet, check mute persistence/reduced motion/keyboard-only/video-failure controls and exercise import/export with test data.
- [ ] Run `npm test`, `npm run typecheck`, `npm run build`, and existing browser verification against a fresh production build; distinguish passed checks from anything the environment genuinely prevents.
- [ ] Deliver the updated project archive, concise handover with Windows PowerShell run commands, asset inventory/origins/sizes, and desktop/mobile screenshots.
