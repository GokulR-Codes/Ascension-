// Optional sound cues (OFF by default: Settings.sound.enabled). `cueFor` is pure and tested; `playCue` uses WebAudio and never throws.
import type { NoticeKind } from './settings';
import { getAudioContext } from './audio';

export interface Note { freq: number; at: number; dur: number }
const CUES: Partial<Record<NoticeKind, Note[]>> = {
  xp: [{ freq: 660, at: 0, dur: 0.09 }],
  quest: [{ freq: 523, at: 0, dur: 0.09 }, { freq: 784, at: 0.09, dur: 0.14 }],
  level: [{ freq: 523, at: 0, dur: 0.12 }, { freq: 659, at: 0.12, dur: 0.12 }, { freq: 784, at: 0.24, dur: 0.12 }, { freq: 1047, at: 0.36, dur: 0.3 }],
  rank: [{ freq: 392, at: 0, dur: 0.15 }, { freq: 523, at: 0.15, dur: 0.15 }, { freq: 659, at: 0.3, dur: 0.15 }, { freq: 784, at: 0.45, dur: 0.15 }, { freq: 1047, at: 0.6, dur: 0.4 }],
  achievement: [{ freq: 784, at: 0, dur: 0.1 }, { freq: 988, at: 0.1, dur: 0.1 }, { freq: 1319, at: 0.2, dur: 0.25 }],
  streak: [{ freq: 440, at: 0, dur: 0.1 }, { freq: 660, at: 0.1, dur: 0.2 }],
};
export const cueFor = (kind: NoticeKind): Note[] => CUES[kind] ?? [];
export const clampVolume = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function playCue(kind: NoticeKind, volume: number): void {
  try {
    const notes = cueFor(kind); const vol = clampVolume(volume) * 0.25; if (!notes.length || vol <= 0 || typeof window === 'undefined') return;
    const ctx = getAudioContext(); if (!ctx) return;   // one shared AudioContext for cues, click SFX and voice-adjacent audio
    const t0 = ctx.currentTime;
    for (const n of notes) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = n.freq;
      g.gain.setValueAtTime(0.0001, t0 + n.at); g.gain.exponentialRampToValueAtTime(vol, t0 + n.at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
      o.connect(g).connect(ctx.destination); o.start(t0 + n.at); o.stop(t0 + n.at + n.dur + 0.02);
    }
  } catch { /* audio is a nicety; never break the app */ }
}
