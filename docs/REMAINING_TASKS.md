# Remaining tasks
> **Checkpoint 23 update:** Phase 7 motion/quote milestone is implemented and verified. Gates: 340/340 unit tests (26 files), TypeScript clean, production build successful (12 routes), Phase 7 quote browser suite 12/12. Reviewed captures are in `docs/screenshots/phase7-quotes-*.png`. Read `docs/CHANGELOG.md` for evidence and `docs/KNOWN_ISSUES.md` for open limitations.
> The authoritative, detailed list and exact stopping point are in **`docs/REMAINING_WORK.md`**; the concise continuation note is **`docs/CONTINUE_HERE.md`**. Next major phase: Phase 6 Level-5 gate and evolving `/summary`.

# Remaining tasks (priority order)
**OWNER RULE (all phases): voice-over is mandatory, never optional: `docs/VOICE_POLICY.md`. Every spoken line goes through `useVoice().say()` + `CaptionWindow`; no voice toggle; no captions-only mode.**
Programme = the master's prompt phases 0–8. Phases 0–7 have completed their scripted gates; Phase 8 remains.

1. **Phase 2 voice follow-up:** a human must listen to the mandatory Web Speech and bundled fallback narration, including caption timing; preserve the working fallback and follow `docs/VOICE_POLICY.md`.
2. **Phase 3 small follow-ups:** optional DST/midnight browser test, weekly per-Quest bar, and real-device check; see `docs/REMAINING_WORK.md` §4.
3. **Phase 4:** complete in Checkpoint 20; scope and evidence in `docs/CHANGELOG.md`.
4. **Phase 5:** complete in Checkpoint 21; level-up cinema, level-5 milestone, persistent hunter title/evolution and evidence in `docs/CHANGELOG.md`.
5. **Phase 6:** Level-5 gate and evolving `/summary`, without adding a ninth navigation link.
6. **Phase 7:** motion layer and at least 60 new original sci-fi quotes without invented attributions.
7. **Phase 8:** themes, keyboard shortcuts, PWA, accessibility/performance work, 360 px mobile check, and final acceptance checklist.
8. **Open baseline/final QA:** known low-core browser checks, real-device and screen-reader passes, human voice listening, and real portrait art; see `docs/KNOWN_ISSUES.md` and `docs/AVATAR_PROMPT.md`.

After each major phase, run `npm test`, `npm run typecheck`, `npm run build`, restart the server, run applicable browser scripts, update docs and create the next numbered archive with `python3 scripts/checkpoint.py NN ../ASCENSION_BACKUPS`. Next checkpoint number: 24.
