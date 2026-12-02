import { describe, it, expect } from 'vitest';
import { RANKS } from './engine';
import { RANK_COLORS, rankColor, rankColorForLevel, allRanksHaveColors, motionMode, cssMotion, sparks } from './visuals';

describe('rank colours', () => {
  it('every rank has a distinct valid hex colour', () => {
    expect(allRanksHaveColors()).toBe(true);
    const colors = RANKS.map(r => RANK_COLORS[r.id]);
    for (const c of colors) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
    expect(new Set(colors).size).toBe(RANKS.length);
  });
  it('unknown rank falls back, level maps to its rank colour', () => {
    expect(rankColor('??')).toBe(RANK_COLORS.E);
    expect(rankColorForLevel(1)).toBe(RANK_COLORS.E);
    expect(rankColorForLevel(5)).toBe(RANK_COLORS.D);
    expect(rankColorForLevel(100)).toBe(RANK_COLORS.SSS);
    expect(rankColorForLevel(9999)).toBe(RANK_COLORS.SSS);
  });
});
describe('motion setting mapping', () => {
  it('maps the three settings', () => {
    expect(motionMode('system')).toBe('user'); expect(motionMode('on')).toBe('always'); expect(motionMode('off')).toBe('never');
    expect(cssMotion('system')).toBe('auto'); expect(cssMotion('on')).toBe('reduce'); expect(cssMotion('off')).toBe('full');
  });
});
describe('sparks', () => {
  it('is deterministic and the requested size', () => {
    expect(sparks(12, 200)).toEqual(sparks(12, 200)); expect(sparks(12, 200)).toHaveLength(12);
    for (const s of sparks(12, 200)) expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(200 * 1.1);
  });
});
