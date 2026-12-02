# Phase 2 (Foundations): status at Checkpoint 17
Built: `src/lib/audio.ts`, `src/lib/speech.ts`, `src/lib/typewriter.ts`, `src/app/audio/{ClickFx.tsx,useVoice.ts}`, `src/app/components/CaptionWindow.tsx`, `src/app/styles/manga.css`, optional `settings.audio`, Settings "Audio and voice"; Checkpoint 18 adds `src/lib/voiceFallback.ts`, `src/app/audio/VoiceStatus.tsx`, `public/voice/`.
Verified: unit, tsc, build, browser `phase9-foundations.js` **27/27 in one run**. Remaining: a human must listen to real audio/voices.

## Update at Checkpoint 18: voice-over made mandatory (owner rule, see `docs/VOICE_POLICY.md`)
- Removed the "Spoken lines" Settings switch; `audio.voice` kept only as a legacy field (parse forces `true`). Global Mute covers effects/click sounds/music only. `channelVolume('voice')` never goes below `VOICE_MIN_VOLUME` = 0.35.
- `createSpeaker` fails over Web Speech -> bundled offline eSpeak (`src/lib/voiceFallback.ts`, `public/voice/*`, `npm run build:voice`) on: no API, undefined API, zero voices, no start within 1.2 s (0 voices) / 3 s, error, block. 2 consecutive failures -> straight to fallback; `retry()` resets. `captions-only` is now a visible defect state.
- New `src/app/audio/VoiceStatus.tsx` (mounted in `Shell`): "Tap to hear the voice" prompt while a line waits for the first gesture; Retry alert if both engines fail. New `useVoiceStatus()` hook; `Speaker` gained `state/engine/subscribe/retry/reset`.
- Bug fixed: a browser exposing `speechSynthesis` as `undefined` crashed the Settings page (`'speechSynthesis' in window` was true). Detection is now by truthiness everywhere.
- Fallback output level: eSpeak amplitude 120 (150 clipped once resampled; peak now ~0.91).
- Tests: +14 (317 total: `speech.test.ts` failover suite, `voiceFallback.test.ts` real-asset synthesis, `audio.test.ts` mandatory-voice cases; two old tests that pinned the optional behaviour were rewritten on purpose). Browser: new `phase11-voice.js` 10/10; `phase9-foundations.js` D7/D8 rewritten, 27/27.
- Open: a human must listen (fallback is intelligible but robotic); GPL licence of eSpeak if ever distributed.

