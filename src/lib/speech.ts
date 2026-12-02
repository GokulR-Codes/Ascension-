// Speech module: Web Speech API wrapper with best-voice selection, GUARANTEED fallback engine and "speak on first gesture".
// VOICE-OVER IS A MANDATORY, NON-OPTIONAL FEATURE (owner's rule): captions accompany every voiced line but never replace it.
// Browsers block audio until the page has had a user gesture, and many (headless, some Linux, in-app browsers) have no Web Speech voices at all,
// so `createSpeaker` fails over to a bundled engine (src/lib/voiceFallback.ts) whenever the browser voice is missing, silent, blocked or errors.
// 'captions-only' is therefore a defect state, surfaced visibly by the UI. Pure helpers are unit tested; `createSpeaker` takes an injectable
// environment so the whole state machine is testable without a browser.
import { createFallbackVoice } from './voiceFallback';

export interface VoiceInfo { name: string; lang: string; localService: boolean; default: boolean }
export interface VoicePrefs { name?: string; lang?: string }
const NATURAL = /natural|neural|online|premium|enhanced|google|siri|samantha|aria|jenny|guy|zira|daniel|karen|moira|tessa|serena|libby|sonia/i;
const ROBOTIC = /espeak|festival|compact|novelty|whisper|bad news|bells|boing|bubbles|cellos|zarvox|trinoids|organ|albert|jester|superstar|hysterical|deranged/i;

/** Score one voice for a preferred language. Higher is better; -1 = unusable for this language. */
export function scoreVoice(v: VoiceInfo, lang: string): number {
  const want = lang.toLowerCase(), have = v.lang.toLowerCase().replace('_', '-');
  const wantBase = want.split('-')[0]; let s = 0;
  if (have === want) s += 40; else if (have.split('-')[0] === wantBase) s += 25; else return -1;
  if (NATURAL.test(v.name)) s += 20;
  if (ROBOTIC.test(v.name)) s -= 30;
  if (v.default) s += 3;
  if (v.localService) s += 2;                    // local voices start instantly and work offline
  return s;
}
/** Chosen voice: the user's saved voice if still installed, else the best-scoring voice for the language, else null (caption only / engine default). */
export function pickVoice(voices: VoiceInfo[], prefs: VoicePrefs = {}): VoiceInfo | null {
  if (!voices.length) return null;
  if (prefs.name) { const exact = voices.find(v => v.name === prefs.name); if (exact) return exact; }
  const lang = prefs.lang || 'en-US'; let best: VoiceInfo | null = null, bs = -1;
  for (const v of voices) { const s = scoreVoice(v, lang); if (s > bs) { best = v; bs = s; } }
  return best;
}
/** Voices for the settings picker: best first, same language family only unless that leaves nothing. */
export function voiceChoices(voices: VoiceInfo[], lang = 'en-US'): VoiceInfo[] {
  const ranked = voices.map(v => ({ v, s: scoreVoice(v, lang) })).filter(x => x.s >= 0).sort((a, b) => b.s - a.s || a.v.name.localeCompare(b.v.name)).map(x => x.v);
  return ranked.length ? ranked : [...voices].sort((a, b) => a.name.localeCompare(b.name));
}
/** Long utterances are cut off by some engines (Chrome stops after ~15 s), so speak sentence-sized chunks. */
export function splitForSpeech(text: string, max = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim(); if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]*\s*/g) ?? [clean]; const out: string[] = []; let cur = '';
  const push = () => { if (cur.trim()) out.push(cur.trim()); cur = ''; };
  for (const s of sentences) {
    if (s.length > max) { push(); const words = s.split(' '); for (const w of words) { if ((cur + ' ' + w).trim().length > max) push(); cur = (cur + ' ' + w).trim(); } push(); continue; }
    if ((cur + s).length > max) push(); cur += s;
  }
  push(); return out;
}
/** Rough spoken duration, used to pace the typewriter caption when no real speech timing exists (muted, no voices, blocked). */
export function estimateSpeechMs(text: string, rate = 1): number {
  const r = Number.isFinite(rate) ? Math.min(2, Math.max(0.5, rate)) : 1; const chars = text.replace(/\s+/g, ' ').trim().length;
  return Math.max(900, Math.round((chars / 14) * 1000 / r) + 250);          // ~14 characters per second at rate 1
}

/** 'spoken' = the browser's Web Speech voice; 'fallback' = the bundled engine voiced it (still voiced, never silent);
 *  'captions-only' = NOTHING could voice the line: a DEFECT state the UI must surface visibly and offer a retry for, never a normal outcome. */
export type SpeakStatus = 'spoken' | 'fallback' | 'captions-only' | 'cancelled';
export type VoiceState = 'idle' | 'waiting' | 'speaking';   // 'waiting' = a line is queued until the first tap (browsers forbid audio before a gesture)
export type VoiceEngine = 'web' | 'fallback' | 'none';
export interface SpeakOptions { voiceName?: string; lang?: string; rate?: number; volume?: number; pitch?: number }
export interface SpeakHandle { estMs: number; done: Promise<SpeakStatus>; cancel: () => void }

/** The always-available engine used when Web Speech is missing, has no voices, never starts, or errors. */
export interface FallbackEnv {
  /** Speak one chunk; resolve true when it finished (or was cancelled), false if the engine could not run. */
  speak: (text: string, o: { rate: number; volume: number }) => Promise<boolean>;
  cancel: () => void;
}
/** What `createSpeaker` needs from the browser. `browserEnv()` builds the real one; tests pass a fake. */
export interface SpeechEnv {
  available: () => boolean;
  voices: () => VoiceInfo[];
  /** Speak one chunk; resolve true when it finished normally, false if the engine errored, never started or was blocked. */
  speakChunk: (text: string, o: { voice: VoiceInfo | null; lang: string; rate: number; volume: number; pitch: number }) => Promise<boolean>;
  cancel: () => void;
  hasGesture: () => boolean;
  onGesture: (cb: () => void) => () => void;
  fallback?: FallbackEnv;
}
export interface Speaker {
  speak: (text: string, o?: SpeakOptions) => SpeakHandle;
  cancel: () => void;
  /** True when a line is waiting for the first user gesture. */
  pending: () => boolean;
  state: () => VoiceState;
  /** Which engine voiced the most recent line (null before any line). */
  engine: () => VoiceEngine | null;
  subscribe: (cb: () => void) => () => void;
  /** Speak the most recent line again (after a failure or a missed tap); null if there was none. Also clears remembered failures. */
  retry: () => SpeakHandle | null;
  /** Forget remembered Web Speech failures so the next line tries the browser voice again (used by "Test voice"). */
  reset: () => void;
}
const MAX_WEB_FAILURES = 2;   // after this many consecutive browser-voice failures, go straight to the fallback engine (no repeated start-up delay)
export function createSpeaker(env: SpeechEnv): Speaker {
  let lastText = '', lastOpts: SpeakOptions = {}, token = 0, waiting: { off: () => void; resolve: (s: SpeakStatus) => void } | null = null, state: VoiceState = 'idle', last: VoiceEngine | null = null, webFailures = 0;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach(f => { try { f(); } catch { /* a bad subscriber must not break speech */ } });
  const setState = (s: VoiceState) => { if (s === state) return; state = s; emit(); };
  const cancel = () => {
    token++; const w = waiting; waiting = null; w?.off(); w?.resolve('cancelled');
    try { env.cancel(); } catch { /* nothing to cancel */ } try { env.fallback?.cancel(); } catch { /* nothing to cancel */ } setState('idle');
  };
  const speak = (text: string, o: SpeakOptions = {}): SpeakHandle => {
    lastText = text; lastOpts = o; cancel(); const my = token; const rate = Math.min(1.3, Math.max(0.7, o.rate ?? 1));
    const estMs = estimateSpeechMs(text, rate); const chunks = splitForSpeech(text);
    let resolve!: (s: SpeakStatus) => void; const done = new Promise<SpeakStatus>(r => { resolve = r; });
    const handle: SpeakHandle = { estMs, done, cancel: () => { if (token === my) cancel(); resolve('cancelled'); } };
    const volume = Math.min(1, Math.max(0, o.volume ?? 1)); const web = env.available(), fb = !!env.fallback;
    if (!chunks.length || volume <= 0 || (!web && !fb)) { last = 'none'; emit(); resolve('captions-only'); return handle; }
    const end = (s: SpeakStatus, e: VoiceEngine | null) => { if (token !== my) { resolve('cancelled'); return; } if (e) last = e; if (state === 'idle') emit(); else setState('idle'); resolve(s); };
    const run = async () => {
      setState('speaking'); let i = 0;
      if (web && webFailures < MAX_WEB_FAILURES) {
        let voice: VoiceInfo | null = null; try { voice = pickVoice(env.voices(), { name: o.voiceName, lang: o.lang }); } catch { /* engine default */ }
        const lang = voice?.lang ?? o.lang ?? 'en-US';
        try { for (; i < chunks.length; i++) { if (token !== my) { resolve('cancelled'); return; } if (!(await env.speakChunk(chunks[i], { voice, lang, rate, volume, pitch: o.pitch ?? 1 }))) break; } } catch { /* fail over from chunk i */ }
        if (token !== my) { resolve('cancelled'); return; }
        if (i >= chunks.length) { webFailures = 0; end('spoken', 'web'); return; }
        webFailures++;
      }
      if (env.fallback) {                                  // browser voice unavailable or failed: the bundled engine takes over from the chunk that failed
        try { for (; i < chunks.length; i++) { if (token !== my) { resolve('cancelled'); return; } if (!(await env.fallback.speak(chunks[i], { rate, volume }))) { end('captions-only', 'none'); return; } } } catch { end('captions-only', 'none'); return; }
        end('fallback', 'fallback'); return;
      }
      end('captions-only', 'none');
    };
    if (env.hasGesture()) void run();
    else { setState('waiting'); const off = env.onGesture(() => { waiting = null; if (token === my) void run(); }); waiting = { off, resolve }; }   // speak on the first tap; caption is already visible
    return handle;
  };
  const retry = (): SpeakHandle | null => { webFailures = 0; return lastText ? speak(lastText, lastOpts) : null; };
  return { speak, cancel, retry, pending: () => waiting !== null, state: () => state, engine: () => last, subscribe: cb => { subs.add(cb); return () => { subs.delete(cb); }; }, reset: () => { webFailures = 0; } };
}

const START_TIMEOUT_MS = 3000, START_TIMEOUT_NO_VOICES_MS = 1200;   // a browser that reports zero voices is almost certainly silent: fail over sooner
/** The real browser environment. Safe to import on the server: nothing touches `window` until a method is called. */
export function browserEnv(): SpeechEnv {
  let gesture = false; const listeners = new Set<() => void>(); let armed = false;
  const arm = () => {
    if (armed || typeof window === 'undefined') return; armed = true;
    const fire = () => { gesture = true; for (const e of ['pointerdown', 'keydown', 'touchstart']) window.removeEventListener(e, fire, true); const cbs = [...listeners]; listeners.clear(); cbs.forEach(cb => cb()); };
    for (const e of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(e, fire, { capture: true, passive: true });
  };
  const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null);   // truthiness, not `in`: a browser can expose the property as undefined
  arm();
  return {
    available: () => synth() !== null,
    voices: () => (synth()?.getVoices() ?? []).map(v => ({ name: v.name, lang: v.lang, localService: v.localService, default: v.default })),
    hasGesture: () => gesture || (typeof navigator !== 'undefined' && (navigator as any).userActivation?.hasBeenActive === true),
    onGesture: cb => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    cancel: () => { try { synth()?.cancel(); } catch { /* ignore */ } },
    fallback: fallbackEnv(),
    speakChunk: (text, o) => new Promise<boolean>(res => {
      const s = synth(); if (!s) { res(false); return; }
      try {
        const u = new SpeechSynthesisUtterance(text); u.lang = o.lang; u.rate = o.rate; u.volume = o.volume; u.pitch = o.pitch;
        if (o.voice) { const real = s.getVoices().find(v => v.name === o.voice!.name); if (real) u.voice = real; }
        let settled = false, started = false; const end = (ok: boolean) => { if (!settled) { settled = true; clearTimeout(guard); clearTimeout(startGuard); res(ok); } };
        const guard = setTimeout(() => end(false), Math.max(4000, estimateSpeechMs(text, o.rate) * 3));   // some engines never fire onend
        // Engines with no usable voice accept the utterance and then do nothing at all: if it has not STARTED soon, give up so the fallback speaks.
        const startGuard = setTimeout(() => { if (!started) { end(false); try { s.cancel(); } catch { /* ignore */ } } }, (() => { try { return s.getVoices().length === 0 ? START_TIMEOUT_NO_VOICES_MS : START_TIMEOUT_MS; } catch { return START_TIMEOUT_MS; } })());
        u.onstart = () => { started = true; clearTimeout(startGuard); };
        u.onend = () => end(true); u.onerror = e => end((e as SpeechSynthesisErrorEvent).error === 'canceled' || (e as SpeechSynthesisErrorEvent).error === 'interrupted');
        try { s.resume(); } catch { /* some engines start paused */ }
        s.speak(u);
      } catch { res(false); }
    }),
  };
}
let shared: Speaker | null = null;
/** One speaker for the whole app so a new line always cancels the previous one. */
export const appSpeaker = (): Speaker => (shared ??= createSpeaker(browserEnv()));

function fallbackEnv(): FallbackEnv | undefined { return typeof window === 'undefined' ? undefined : fallbackSingleton(); }
let fb: FallbackEnv | undefined; const fallbackSingleton = (): FallbackEnv => (fb ??= createFallbackVoice());
