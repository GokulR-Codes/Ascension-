import { describe, it, expect } from 'vitest';
import { ambientParams, focusRing, AMBIENT_MAX_GAIN, startAmbient } from './ambient';

describe('ambient + focus ring (pure parts)', () => {
  it('volume maps to a bounded gain and clamps bad input', () => {
    expect(ambientParams(0).gain).toBe(0); expect(ambientParams(1).gain).toBeCloseTo(AMBIENT_MAX_GAIN); expect(ambientParams(7).gain).toBeCloseTo(AMBIENT_MAX_GAIN); expect(ambientParams(-3).gain).toBe(0); expect(ambientParams(NaN).gain).toBe(0);
  });
  it('focus ring lights one tick per ACTIVE minute, caps at 25 and flags the bonus', () => {
    expect(focusRing(0)).toEqual({ lit: 0, pct: 0, bonusReached: false });
    expect(focusRing(7.5 * 60000).lit).toBe(7); expect(focusRing(24.9 * 60000).bonusReached).toBe(false);
    const done = focusRing(90 * 60000); expect(done.lit).toBe(25); expect(done.pct).toBe(100); expect(done.bonusReached).toBe(true);
    expect(focusRing(-5).lit).toBe(0); expect(focusRing(NaN).lit).toBe(0);
  });
  it('startAmbient never throws without an AudioContext (node/SSR) and returns null', () => { expect(startAmbient(0.5)).toBeNull(); });
});
