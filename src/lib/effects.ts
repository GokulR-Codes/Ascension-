// Atmosphere intensity. Pure (no DOM) so the policy is unit tested; the world layer only feeds it device signals.
import type { EffectsSetting } from './settings';

export type EffectsLevel = 'full' | 'balanced' | 'minimal';
export interface EffectsEnv { reducedMotion: boolean; coarsePointer: boolean; cores: number; saveData: boolean; hidden?: boolean }

/** Explicit preference wins. `auto` picks from device signals. Reduced motion and data-saver always force `minimal` (no canvas loop at all). */
export function resolveEffects(setting: EffectsSetting, env: EffectsEnv): EffectsLevel {
  if (env.reducedMotion || env.saveData) return 'minimal';
  if (setting !== 'auto') return setting;
  if (env.coarsePointer) return 'balanced';
  return env.cores >= 8 ? 'full' : 'balanced';
}
/** Hard cap on mana particles: a fixed budget per level, scaled down on small viewports, and calmer while a study session is running. */
export const PARTICLE_CAP = { full: 70, balanced: 30, minimal: 0 } as const;
export function particleBudget(level: EffectsLevel, width: number, height: number, focus: boolean): number {
  const cap = PARTICLE_CAP[level]; if (cap === 0) return 0;
  const area = Math.max(0, width) * Math.max(0, height);
  const k = Number.isFinite(area) ? Math.min(1, area / (1280 * 720)) : 1;
  const scaled = Math.round(cap * k);
  return Math.max(6, Math.round(focus ? scaled * 0.4 : scaled));
}
/** Pixel ratio is clamped so the canvas never renders at 3x on a phone. */
export const clampDpr = (dpr: number, level: EffectsLevel): number => Math.min(level === 'full' ? 2 : 1.25, Math.max(1, Number.isFinite(dpr) ? dpr : 1));
/** Mist density 0..1: lighter during a running session, never fully off while effects are on. */
export const mistDensity = (level: EffectsLevel, focus: boolean): number => (level === 'minimal' ? 0.5 : (level === 'full' ? 1 : 0.7) * (focus ? 0.55 : 1));
/** Deterministic PRNG so particle layouts are reproducible in tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
