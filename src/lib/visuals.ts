// Pure presentation helpers (no React) so they can be unit tested.
import { RANKS, rankFor } from './engine';
import type { Settings } from './settings';

/** One accent colour per rank, kept inside the app palette family (see globals.css). */
export const RANK_COLORS: Record<string, string> = {
  E: '#8FA3BF', D: '#49D99A', C: '#4D9EFF', B: '#9B7BFF', A: '#FFB84D', S: '#FF7A59', SS: '#FF5D8F', SSS: '#9FF0FF',
};
export const rankColor = (rankId: string): string => RANK_COLORS[rankId] ?? RANK_COLORS.E;
export const rankColorForLevel = (level: number): string => rankColor(rankFor(level).id);
export const allRanksHaveColors = (): boolean => RANKS.every(r => typeof RANK_COLORS[r.id] === 'string');

/** Maps Settings.reducedMotion to Motion's MotionConfig `reducedMotion` prop. */
export type MotionMode = 'user' | 'always' | 'never';
export const motionMode = (s: Settings['reducedMotion']): MotionMode => (s === 'on' ? 'always' : s === 'off' ? 'never' : 'user');
/** Value for <html data-motion>; drives the CSS animation switch. 'auto' defers to prefers-reduced-motion. */
export const cssMotion = (s: Settings['reducedMotion']): 'reduce' | 'full' | 'auto' => (s === 'on' ? 'reduce' : s === 'off' ? 'full' : 'auto');

/** Deterministic spark burst for the level-up cinematic (no Math.random: stable between renders). */
export function sparks(n: number, radius: number): { x: number; y: number; delay: number; size: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.12; const r = radius * (0.7 + ((i * 37) % 10) / 25);
    return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r), delay: 0.25 + (i % 5) * 0.05, size: 4 + (i % 3) * 2 };
  });
}
