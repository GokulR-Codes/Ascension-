// The GUARANTEED voice. Voice-over is mandatory in Ascension, so when the browser's own Web Speech voice is missing, silent or blocked, this
// engine (eSpeak through meSpeak, bundled in public/voice/ by `npm run build:voice`, GPL, see public/voice/NOTICE.txt) synthesizes the line to
// a WAV and plays it through the shared WebAudio context. It is lazy-loaded (1.2 MB) only the first time it is needed and works fully offline.
// To swap in a better engine later, keep the `FallbackEnv` shape: `speak(text, {rate, volume}) -> Promise<boolean>` and `cancel()`.
import { getAudioContext } from './audio';
import type { FallbackEnv } from './speech';

interface MeSpeak { loadConfig(c: object): void; loadVoice(v: object): void; speak(text: string, o: Record<string, unknown>): ArrayBuffer | null }
const BASE = '/voice'; export const FALLBACK_VOICE_ID = 'en/en-us';
/** 120 keeps the peak at ~0.90 of full scale (150 clips once resampled by the browser); loudness is raised with the gain node instead. */
export const FALLBACK_AMPLITUDE = 120;
let loading: Promise<MeSpeak | null> | null = null;
const loadScript = (src: string) => new Promise<void>((ok, bad) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => bad(new Error('voice engine script failed')); document.head.appendChild(s); });
/** Loads the engine once. Resolves null (and allows a later retry) if any file is missing. */
export function loadFallbackEngine(): Promise<MeSpeak | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  loading ??= (async () => {
    try {
      const g = globalThis as unknown as { __ascensionMeSpeak?: MeSpeak };
      if (!g.__ascensionMeSpeak) await loadScript(`${BASE}/mespeak.js`);
      const m = g.__ascensionMeSpeak; if (!m) return null;
      const [cfg, voice] = await Promise.all([fetch(`${BASE}/mespeak_config.json`).then(r => r.json()), fetch(`${BASE}/en-us.json`).then(r => r.json())]);
      m.loadConfig(cfg); m.loadVoice(voice); return m;
    } catch { loading = null; return null; }
  })();
  return loading;
}
/** Warm the engine ahead of time on devices that clearly cannot use Web Speech, so the first line has no load delay. Safe to call repeatedly. */
export function prewarmFallbackIfNeeded(): void {
  try {
    if (typeof window === 'undefined') return;
    const none = !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined';
    if (none) { void loadFallbackEngine(); return; }
    setTimeout(() => { try { if (!window.speechSynthesis || window.speechSynthesis.getVoices().length === 0) void loadFallbackEngine(); } catch { /* ignore */ } }, 2000);   // voices load async: still none after 2 s
  } catch { /* never throw from a warm-up */ }
}
/** eSpeak speed (words/min) for a rate multiplier, and the output gain; exported for tests. */
export const fallbackSpeed = (rate: number) => Math.round(165 * Math.min(1.3, Math.max(0.7, Number.isFinite(rate) ? rate : 1)));
export function createFallbackVoice(): FallbackEnv {
  let tok = 0, current: AudioBufferSourceNode | null = null;
  const stop = () => { const c = current; current = null; try { c?.stop(); } catch { /* already stopped */ } };
  return {
    async speak(text, { rate, volume }) {
      const my = ++tok; stop();
      try {
        const [eng, ctx] = [await loadFallbackEngine(), getAudioContext()]; if (!eng || !ctx) return false;
        const wav = eng.speak(text, { rawdata: true, voice: FALLBACK_VOICE_ID, speed: fallbackSpeed(rate), pitch: 52, amplitude: FALLBACK_AMPLITUDE, wordgap: 1 }); if (!wav) return false;
        const buf = await ctx.decodeAudioData(wav.slice(0)); if (my !== tok) return true;           // superseded or cancelled while decoding
        if (ctx.state === 'suspended') await ctx.resume();
        return await new Promise<boolean>(res => {
          const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; g.gain.value = Math.min(1, Math.max(0, volume)); src.connect(g).connect(ctx.destination);
          current = src; src.onended = () => { if (current === src) current = null; try { src.disconnect(); g.disconnect(); } catch { /* gone */ } res(true); }; src.start();
        });
      } catch { return false; }
    },
    cancel() { tok++; stop(); },
  };
}
