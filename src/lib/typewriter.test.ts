import { describe, it, expect } from 'vitest';
import { chars, revealCount, typeMs } from './typewriter';
describe('typewriter', () => {
  it('reveals proportionally and clamps', () => { expect(revealCount(10, 0, 1000)).toBe(0); expect(revealCount(10, 500, 1000)).toBe(5); expect(revealCount(10, 5000, 1000)).toBe(10); expect(revealCount(0, 100, 1000)).toBe(0); });
  it('bad timing shows everything (never hides text forever)', () => { expect(revealCount(10, 100, 0)).toBe(10); expect(revealCount(10, 100, NaN)).toBe(10); expect(revealCount(10, NaN, 1000)).toBe(0); expect(revealCount(10, -5, 1000)).toBe(0); });
  it('counts characters, not UTF-16 units', () => { expect(chars('a😀b').length).toBe(3); expect(chars('日本語')).toEqual(['日', '本', '語']); });
  it('pace is bounded and follows spoken time when known', () => { expect(typeMs(1)).toBe(300); expect(typeMs(100000)).toBe(9000); expect(typeMs(40, 2000)).toBe(1800); });
});
