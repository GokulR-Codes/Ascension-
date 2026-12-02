// Optional focus ambience: a quiet generated drone (no audio files, no licensing). Never autoplays: only starts from an explicit click.
// `ambientParams` and `focusRing` are pure and tested; the WebAudio part never throws and does nothing without a browser AudioContext.
export const AMBIENT_MAX_GAIN = 0.12;
export interface AmbientParams { gain: number; partials: { freq: number; gain: number; detune: number }[]; lowpass: number; lfoHz: number }
/** Volume 0..1 -> gains. Out-of-range or non-finite volume is clamped; volume 0 means silent. */
export function ambientParams(volume: number): AmbientParams {
  const v = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0;
  return { gain: v * AMBIENT_MAX_GAIN, lowpass: 520, lfoHz: 0.07, partials: [{ freq: 55, gain: 1, detune: 0 }, { freq: 82.4, gain: 0.55, detune: 4 }, { freq: 110, gain: 0.35, detune: -5 }, { freq: 164.8, gain: 0.18, detune: 7 }] };
}
export const FOCUS_RING_MIN = 25;
/** Ring state for a running session: how many of the 25 one-minute ticks are lit toward the focus bonus. Based on ACTIVE study time only. */
export function focusRing(activeMs: number): { lit: number; pct: number; bonusReached: boolean } {
  const min = Math.max(0, Number.isFinite(activeMs) ? activeMs : 0) / 60000;
  const lit = Math.min(FOCUS_RING_MIN, Math.floor(min));
  return { lit, pct: Math.min(100, (min / FOCUS_RING_MIN) * 100), bonusReached: min >= FOCUS_RING_MIN };
}

export interface AmbientHandle { stop: () => void; setVolume: (v: number) => void }
export function startAmbient(volume: number): AmbientHandle | null {
  try {
    if (typeof window === 'undefined') return null;
    const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as any).webkitAudioContext; if (!AC) return null;
    const ctx = new AC(); if (ctx.state === 'suspended') void ctx.resume();
    const p = ambientParams(volume); const master = ctx.createGain(); master.gain.value = 0.0001; master.gain.exponentialRampToValueAtTime(Math.max(0.0002, p.gain), ctx.currentTime + 2.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.lowpass; lp.connect(master); master.connect(ctx.destination);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = p.lfoHz; lfoG.gain.value = 180; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    const oscs = p.partials.map(pt => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = pt.freq; o.detune.value = pt.detune; g.gain.value = pt.gain * 0.5; o.connect(g); g.connect(lp); o.start(); return o; });
    return {
      setVolume: v => { try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(Math.max(0.0002, ambientParams(v).gain), ctx.currentTime + 0.3); } catch { /* ignore */ } },
      stop: () => { try { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.6); setTimeout(() => { try { oscs.forEach(o => o.stop()); lfo.stop(); void ctx.close(); } catch { /* ignore */ } }, 700); } catch { /* ignore */ } },
    };
  } catch { return null; }
}
