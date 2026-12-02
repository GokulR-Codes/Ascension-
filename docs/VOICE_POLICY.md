# VOICE-OVER POLICY (non-negotiable, set by the owner)

> "Voice lines aren't optional. Voice-over is an important feature of this website. It cannot be compromised."

Every line the character speaks (greeting, onboarding, tour, level-up, Level-5 gate, Summary narration, motivation) MUST be **voiced**.
Captions (`CaptionWindow`) accompany every voiced line for accessibility and sync; they are **never a substitute** for the voice.

## What this means in code (all implemented in Checkpoint 18)
1. **No off switch.** There is no setting that disables the voice. `settings.audio.voice` is a legacy field kept only for old backups: `parseAudio` always returns `true`; nothing reads it. Do not add a "voice on/off", "captions only" or "narration" toggle anywhere (Settings, onboarding, tour, quick actions).
2. **Mute and master cannot silence it.** `channelVolume(s,'voice')` ignores `audio.muted` and the legacy flag and never goes below `VOICE_MIN_VOLUME` (0.35). The Mute checkbox only covers effects, click sounds and music. The device's own volume is the user's final control.
3. **Guaranteed engine tiers** (`src/lib/speech.ts` `createSpeaker`):
   - Tier 1: the browser's Web Speech voice (best installed voice, user's choice/speed from Settings).
   - Tier 2 (automatic failover): the bundled offline eSpeak voice (`src/lib/voiceFallback.ts`, assets in `public/voice/`, 1.2 MB, lazy-loaded). Used when Web Speech is missing, reports no voices, never starts (1.2 s / 3 s start timeout), errors or is blocked. After 2 consecutive Web Speech failures it goes straight to Tier 2 (`retry()`/Test voice re-tries Tier 1).
   - `captions-only` is now a **defect state** (both tiers failed). The UI shows a visible alert with a Retry button (`src/app/audio/VoiceStatus.tsx`). Never treat it as normal.
4. **Autoplay rules.** Browsers forbid audio before a user gesture. A line requested before any tap is queued (`state() === 'waiting'`), a prominent "Tap to hear the voice" prompt is shown (`VoiceStatus`), and the line plays on the first tap/key. Phase 4's "Tap to Begin" gate must be the first thing a visitor sees so that every later line has a gesture and plays immediately.
5. **How to add a voiced line (all future phases):** `const { say } = useVoice(); const h = say(text);` then render `<CaptionWindow text={text} durationMs={h.estMs} />`. Do not call `speechSynthesis` directly. Do not skip `say` because "captions are enough". Cancel with `stop()` when the line is dismissed.
6. **Every voiced feature needs a test** that the line reaches `say`/the speaker (unit with `createSpeaker` + fake env, and a browser check like `scripts/browser-verify/phase11-voice.js`, which verifies real audio reaches WebAudio even in a browser with zero voices).

## Verification status (honest)
- Verified automatically: failover logic (unit), that the shipped eSpeak assets synthesize a valid, non-clipping, multi-second WAV (unit), and in real headless Chromium (0 voices): the line is synthesized and sent to WebAudio at the right gain, mute/master 0 still voiced, no console errors (`phase11-voice.js` 10/10).
- NOT verifiable headlessly: how it actually SOUNDS on real speakers/headphones, and the quality of each OS's Web Speech voices. A human must listen once (see REMAINING_WORK.md).
- Known quality trade-off: the Tier-2 eSpeak voice is intelligible but robotic. It exists so voice is NEVER silent. It is meant to be replaced/upgraded (pre-rendered neural audio for the fixed lines, or an in-browser neural TTS) without touching callers: keep the `FallbackEnv` shape.
- LICENSE: the bundled meSpeak/eSpeak engine is GPL. Fine for a private/personal app; if Ascension is ever distributed, replace Tier 2 with a permissively licensed engine or pre-rendered audio (see `public/voice/NOTICE.txt`).
