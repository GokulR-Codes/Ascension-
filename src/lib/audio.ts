// Phase 2 audio engine: shared AudioContext, channel volumes, and the synthesized click-SFX set (no audio files, no licensing).
// Pure parts (channelVolume, sfxKindFor, SFX specs) are unit tested; the WebAudio part never throws and does nothing without a browser.
import type { Settings } from './settings';

export type Channel = 'cue' | 'sfx' | 'voice' | 'music';
/** VOICE-OVER IS A CORE, NON-OPTIONAL FEATURE (owner's rule). The voice channel ignores global mute and the legacy `audio.voice` flag, and the master
 *  slider can only turn it down to this floor, never to silence. The device's own volume is the user's final control. */
export const VOICE_MIN_VOLUME = 0.35;
/** Final 0..1 volume for a channel. Global mute, the master slider and each channel's own switch apply to cues, SFX and music; 0 means "do not play".
 *  The `voice` channel is never 0 (see VOICE_MIN_VOLUME). */
export function channelVolume(s: Settings, ch: Channel): number {
  const a = s.audio;
  const m = Number.isFinite(a.master) ? Math.min(1, Math.max(0, a.master)) : 0;
  if (ch === 'voice') return Math.max(VOICE_MIN_VOLUME, m);
  if (a.muted) return 0;
  switch (ch) {
    case 'cue': return s.sound.enabled ? m * s.sound.volume : 0;   // reward cues keep their original opt-in switch + volume
    case 'sfx': return a.sfx ? m : 0;
    case 'music': return a.music ? m * s.sound.volume : 0;
  }
}

export type SfxKind = 'pop' | 'tick' | 'confirm' | 'error';
export interface SfxVoice { type: OscillatorType; from: number; to: number; at: number; dur: number; gain: number }
/** Short layered blips. Frequencies sweep (from -> to) for the "animated" pop feel; every sound is under 0.3 s. */
export const SFX: Record<SfxKind, SfxVoice[]> = {
  pop: [{ type: 'triangle', from: 420, to: 880, at: 0, dur: 0.09, gain: 1 }, { type: 'sine', from: 1320, to: 1760, at: 0.02, dur: 0.07, gain: 0.35 }],
  tick: [{ type: 'square', from: 1500, to: 1100, at: 0, dur: 0.035, gain: 0.45 }],
  confirm: [{ type: 'triangle', from: 660, to: 660, at: 0, dur: 0.08, gain: 0.9 }, { type: 'triangle', from: 990, to: 1320, at: 0.07, dur: 0.14, gain: 1 }],
  error: [{ type: 'sawtooth', from: 300, to: 190, at: 0, dur: 0.12, gain: 0.7 }, { type: 'sawtooth', from: 230, to: 140, at: 0.1, dur: 0.14, gain: 0.7 }],
};
export const SFX_KINDS = Object.keys(SFX) as SfxKind[];
export const SFX_MIN_GAP_MS = 35;       // identical clicks closer than this are dropped (double events, key repeat)
export const SFX_MAX_VOICES = 12;       // hard cap on simultaneously sounding oscillators

/** Minimal element description so classification is testable without a DOM. `domDescribe` builds one from a real element. */
export interface ElDesc { tag: string; type?: string; role?: string; className?: string; text?: string; sfx?: string; disabled?: boolean; pressed?: boolean; expanded?: boolean; hasHref?: boolean; inTablist?: boolean }
const DESTRUCTIVE = /\b(delete|remove|cancel|discard|reset|clear|wipe|close|dismiss|skip|stop|quit|abandon|forget)\b/i;
const AFFIRM = /\b(save|add|create|confirm|start|begin|done|complete|finish|continue|import|export|apply|submit|log|record|yes|ok|accept|next|unlock|claim|restore|resume)\b/i;
/** Which sound a click on this element should make, or null for no sound. */
export function sfxKindFor(d: ElDesc): SfxKind | null {
  if (d.sfx) return d.sfx === 'none' ? null : (SFX_KINDS.includes(d.sfx as SfxKind) ? (d.sfx as SfxKind) : null);
  if (d.disabled) return null;
  const tag = d.tag.toLowerCase(), role = d.role ?? '', type = (d.type ?? '').toLowerCase();
  if (tag === 'label') return null;                                   // the label's forwarded click lands on its control
  if (tag === 'input') { if (type === 'checkbox' || type === 'radio') return 'tick'; if (type === 'button' || type === 'submit' || type === 'reset' || type === 'file') return type === 'reset' ? 'error' : 'pop'; return null; }
  if (tag === 'select' || tag === 'textarea') return null;
  if (role === 'tab' || role === 'switch' || role === 'checkbox' || role === 'radio' || role === 'menuitemcheckbox' || role === 'menuitemradio' || d.inTablist) return 'tick';
  if (tag === 'summary') return 'tick';
  if (tag === 'a' || role === 'link') return d.hasHref === false ? null : 'tick';
  if (tag === 'button' || role === 'button' || role === 'menuitem' || role === 'option') {
    if (d.pressed !== undefined || d.expanded !== undefined) return 'tick';   // toggles and disclosures
    const cls = d.className ?? '', text = d.text ?? '';
    if (/\bdanger\b/.test(cls) || DESTRUCTIVE.test(text)) return 'error';
    if (type === 'submit' || AFFIRM.test(text)) return 'confirm';
    return 'pop';
  }
  return null;
}
/** Elements that count as interactive for click feedback (used with Element.closest). */
export const INTERACTIVE_SELECTOR = 'button,a[href],input,summary,[role=button],[role=tab],[role=switch],[role=checkbox],[role=radio],[role=menuitem],[role=option],[data-sfx]';

let ctx: AudioContext | null = null;
export function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as any).webkitAudioContext; if (!AC) return null;
    ctx ??= new AC(); if (ctx.state === 'suspended') void ctx.resume(); return ctx;
  } catch { return null; }
}
let lastAt = 0, lastKind: SfxKind | null = null, live = 0;
/** Plays one SFX. Returns whether anything was scheduled (false = muted, rate-limited or no WebAudio). */
export function playSfx(kind: SfxKind, volume: number, now: number = typeof performance !== 'undefined' ? performance.now() : Date.now()): boolean {
  try {
    const v = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0)) * 0.22; if (v <= 0) return false;
    if (kind === lastKind && now - lastAt < SFX_MIN_GAP_MS) return false;
    const voices = SFX[kind]; if (live + voices.length > SFX_MAX_VOICES) return false;
    const c = getAudioContext(); if (!c) return false;
    lastAt = now; lastKind = kind; const t0 = c.currentTime;
    for (const x of voices) {
      const o = c.createOscillator(), g = c.createGain(); live++;
      o.type = x.type; o.frequency.setValueAtTime(x.from, t0 + x.at); if (x.to !== x.from) o.frequency.exponentialRampToValueAtTime(x.to, t0 + x.at + x.dur);
      const peak = Math.max(0.0002, v * x.gain);
      g.gain.setValueAtTime(0.0001, t0 + x.at); g.gain.exponentialRampToValueAtTime(peak, t0 + x.at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + x.at + x.dur);
      o.connect(g).connect(c.destination); o.onended = () => { live = Math.max(0, live - 1); try { o.disconnect(); g.disconnect(); } catch { /* already gone */ } };
      o.start(t0 + x.at); o.stop(t0 + x.at + x.dur + 0.02);
    }
    return true;
  } catch { return false; }
}


export type LevelUpPart = 'charge' | 'hit' | 'chime' | 'sparkle';
export interface LevelUpLayer extends SfxVoice { part: LevelUpPart }
/** One compact manga-style swell: rising charge, low impact, bright chime and high sparkle. */
export const LEVEL_UP_LAYERS: LevelUpLayer[] = [
  { part: 'charge', type: 'sawtooth', from: 110, to: 520, at: 0, dur: 0.42, gain: 0.72 },
  { part: 'hit', type: 'triangle', from: 190, to: 82, at: 0.34, dur: 0.2, gain: 0.95 },
  { part: 'chime', type: 'sine', from: 659, to: 988, at: 0.42, dur: 0.56, gain: 0.58 },
  { part: 'sparkle', type: 'sine', from: 1760, to: 2640, at: 0.68, dur: 0.28, gain: 0.3 },
];
export const MILESTONE_LEVEL_UP_LAYERS: LevelUpLayer[] = [
  { part: 'hit', type: 'sine', from: 82, to: 55, at: 0.3, dur: 0.3, gain: 0.7 },
  { part: 'chime', type: 'triangle', from: 523, to: 1047, at: 0.4, dur: 0.72, gain: 0.5 },
  { part: 'sparkle', type: 'sine', from: 2093, to: 3136, at: 0.82, dur: 0.34, gain: 0.24 },
];
/** Schedules a short layered level-up sound. Reward volume is supplied by channelVolume(settings, 'cue'). */
export function playLevelUpCinematic(volume: number, milestone = false): boolean {
  try {
    const v = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0));
    if (v <= 0 || typeof window === 'undefined') return false;
    const c = getAudioContext(); if (!c) return false;
    const t0 = c.currentTime + 0.01; const scale = v * (milestone ? 0.24 : 0.2);
    const layers = milestone ? [...LEVEL_UP_LAYERS, ...MILESTONE_LEVEL_UP_LAYERS] : LEVEL_UP_LAYERS;
    for (const x of layers) {
      const o = c.createOscillator(), g = c.createGain(); const start = t0 + x.at;
      o.type = x.type; o.frequency.setValueAtTime(x.from, start);
      if (x.to !== x.from) o.frequency.exponentialRampToValueAtTime(x.to, start + x.dur);
      const peak = Math.max(0.0001, scale * x.gain);
      g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(peak, start + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, start + x.dur);
      o.connect(g).connect(c.destination);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* already disconnected */ } };
      o.start(start); o.stop(start + x.dur + 0.025);
    }
    return true;
  } catch { return false; }
}
