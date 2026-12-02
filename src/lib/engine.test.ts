import { describe, it, expect } from 'vitest';
import { xpForLevel, levelInfo, awardXP, rankFor, createQuest, completeQuest, reopenQuest, totalXP, GameState } from './engine';
describe('levels', () => {
  it('thresholds', () => { expect([1,2,3,4].map(xpForLevel)).toEqual([100,283,520,800]); });
  it('level boundaries', () => { expect(levelInfo(99).level).toBe(1); expect(levelInfo(100).level).toBe(2); expect(levelInfo(383).level).toBe(3); });
  it('level 5 needs 1703 cumulative XP', () => { expect(levelInfo(1702).level).toBe(4); expect(levelInfo(1703).level).toBe(5); });
  it('ranks', () => { expect(rankFor(1).id).toBe('E'); expect(rankFor(10).id).toBe('C'); expect(rankFor(100).id).toBe('SSS'); });
});
describe('awardXP', () => {
  it('multi level-up', () => { const r = awardXP([], { amount: 1703, reason: 't', sourceType: 'x', sourceId: '1' }); expect([r.from, r.to]).toEqual([1, 5]); });
  it('rejects bad amounts', () => { expect(() => awardXP([], { amount: 0, reason: '', sourceType: 'x', sourceId: '1' })).toThrow(); });
  it('blocks duplicates', () => { const a = awardXP([], { amount: 10, reason: 'a', sourceType: 'x', sourceId: '1' }); const b = awardXP(a.log, { amount: 10, reason: 'a', sourceType: 'x', sourceId: '1' }); expect(b.tx).toBeNull(); expect(totalXP(b.log)).toBe(10); });
});
describe('quests', () => {
  it('reward by difficulty and no farming', () => {
    const q = createQuest('Solve 5 practice problems', 'HARD');
    let s: GameState = { quests: [q], xpLog: [] };
    s = completeQuest(s, q.id).state; expect(totalXP(s.xpLog)).toBe(75);
    s = completeQuest(reopenQuest(s, q.id), q.id).state; expect(totalXP(s.xpLog)).toBe(75);
    expect(s.xpLog).toHaveLength(1);
  });
  it('rejects empty title', () => { expect(() => createQuest('  ', 'EASY')).toThrow(); });
});
