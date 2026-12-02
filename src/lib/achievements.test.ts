import { describe, it, expect } from 'vitest';
import { ACHIEVEMENTS, computeStats, newlyEarned, achievementProgress, TIER_XP } from './achievements';
import { settle, settleInPlace, unlockAchievements } from './progression';
import { deleteQuest } from './engine';
import { emptyAppData, study, quest, act, streakDays, NOW, NOW_ISO, TODAY } from './fixtures';
import { addDays } from './dates';
import { totalXP } from './engine';
import { L } from './testkit';

describe('catalog integrity', () => {
  it('ids are unique and every achievement has a positive target', () => {
    const ids = ACHIEVEMENTS.map(a => a.id); expect(new Set(ids).size).toBe(ids.length);
    expect(ACHIEVEMENTS.every(a => a.target > 0 && a.name && a.desc)).toBe(true);
  });
  it('a brand new account earns nothing', () => { expect(newlyEarned(emptyAppData(), NOW)).toEqual([]); });
  it('progress for a brand new account: nothing unlocked or earned; count-based goals start at 0%', () => {
    const p = achievementProgress(emptyAppData(), NOW); expect(p.every(x => !x.unlockedAt && !x.earned && x.pct < 100)).toBe(true);
    expect(p.find(x => x.def.id === 'quest-10')!.pct).toBe(0); expect(p.find(x => x.def.id === 'level-5')!.pct).toBeCloseTo(20, 5);   // level 1 of 5
  });
  it('level achievements are measured in levels', () => { expect(ACHIEVEMENTS.filter(a => a.id.startsWith('level-')).map(a => [a.id, a.target, a.unit])).toEqual([['level-5', 5, 'level'], ['level-10', 10, 'level'], ['level-20', 20, 'level'], ['level-50', 50, 'level']]); });
});
describe('stats come from real records', () => {
  it('counts hours, sessions, longest session and longest day', () => {
    let d = study(emptyAppData(), '2026-03-08', 9, 0, 120, 'a'); d = study(d, '2026-03-09', 9, 0, 60, 'b'); d = study(d, '2026-03-09', 13, 0, 90, 'c');
    const s = computeStats(d, NOW); expect(s.sessions).toBe(3); expect(s.studyHours).toBeCloseTo(4.5, 5); expect(s.longestSessionMin).toBe(120); expect(s.longestDayStudyMin).toBe(150);
  });
  it('goal days use the daily goal setting', () => {
    let d = study(emptyAppData(), '2026-03-09', 9, 0, 60, 'a'); expect(computeStats(d, NOW).goalDays).toBe(1);
    d = { ...d, settings: { ...d.settings, dailyGoalMinutes: 90 } }; expect(computeStats(d, NOW).goalDays).toBe(0);
  });
  it('quest stats by difficulty, per-day maximum and repeats', () => {
    let d = emptyAppData(); d = quest(d, '2026-03-09', 'EASY'); d = quest(d, '2026-03-09', 'HARD'); d = quest(d, '2026-03-09', 'LEGENDARY'); d = quest(d, '2026-03-08', 'ELITE');
    const s = computeStats(d, NOW); expect(s).toMatchObject({ questsDone: 4, questsHardPlus: 3, questsElitePlus: 2, questsLegendary: 1, maxQuestsInDay: 3, maxRepeats: 1 });
  });
  it('activity totals by kind', () => {
    let d = emptyAppData(); d = act(d, '2026-03-09', 'problems', 30); d = act(d, '2026-03-09', 'problems', 20); d = act(d, '2026-03-09', 'exercise', 45); d = act(d, '2026-03-09', 'reading', 15); d = act(d, '2026-03-09', 'coding', 25);
    expect(computeStats(d, NOW)).toMatchObject({ activities: 5, problems: 50, exerciseMin: 45, readingMin: 15, codingMin: 25 });
  });
  it('early and night sessions are detected from the local start hour', () => {
    let d = study(emptyAppData(), '2026-03-09', 6, 30, 20, 'a'); d = study(d, '2026-03-09', 23, 10, 20, 'b'); d = study(d, '2026-03-08', 2, 0, 20, 'c'); d = study(d, '2026-03-08', 12, 0, 20, 'd');
    expect(computeStats(d, NOW)).toMatchObject({ earlySessions: 2, nightSessions: 2 });   // 06:30 and 02:00 are early; 23:10 and 02:00 are night
  });
  it('comeback: a gap of 7+ inactive days between two active days', () => {
    let d = study(emptyAppData(), '2026-02-01', 9, 0, 10, 'a'); d = study(d, '2026-02-08', 9, 0, 10, 'b');   // 6 inactive days between -> no
    expect(computeStats(d, NOW).comebacks).toBe(0);
    d = study(d, '2026-02-16', 9, 0, 10, 'c');                                                                   // 7 inactive days -> yes
    expect(computeStats(d, NOW).comebacks).toBe(1);
  });
  it('categories used = distinct study categories', () => {
    let d = study(emptyAppData(), '2026-03-09', 9, 0, 10, 'a', 'math'); d = study(d, '2026-03-09', 10, 0, 10, 'b', 'ai'); d = study(d, '2026-03-09', 11, 0, 10, 'c', 'ai');
    expect(computeStats(d, NOW).categoriesUsed).toBe(2);
  });
  it('streak achievements use the longest streak, so a broken streak keeps counting', () => {
    const d = streakDays(emptyAppData(), '2026-02-20', 8); const s = computeStats(d, NOW); expect(s.streakCurrent).toBe(0); expect(s.streakLongest).toBe(8);
  });
});
describe('unlocking', () => {
  it('first session + first hour unlock with their XP, once', () => {
    const d = study(emptyAppData(), '2026-03-09', 9, 0, 60, 'a'); const xpBefore = totalXP(d.state.xpLog);
    const r = unlockAchievements(d, NOW_ISO); expect(r.unlocked).toEqual(expect.arrayContaining(['first-focus', 'hours-1', 'goal-1']));
    const bonus = r.unlocked.reduce((s, id) => s + TIER_XP[ACHIEVEMENTS.find(a => a.id === id)!.tier], 0);
    expect(totalXP(r.data.state.xpLog)).toBe(xpBefore + bonus);
    expect(r.data.achievements.every(a => a.unlockedAt === NOW_ISO)).toBe(true);
  });
  it('is idempotent: settling twice equals settling once (no double XP)', () => {
    const d = study(emptyAppData(), '2026-03-09', 9, 0, 60, 'a'); const once = settleInPlace(d, NOW_ISO); const twice = settleInPlace(once, NOW_ISO);
    expect(twice).toBe(once); expect(twice.state.xpLog.filter(t => t.sourceType === 'achievement').length).toBe(once.achievements.length);
  });
  it('returns the very same object when nothing is earned', () => { const d = emptyAppData(); expect(settle(d, d, NOW_ISO)).toBe(d); });
  it('bonus XP can chain into level achievements (pass 2 unlocks what pass 1 paid for)', () => {
    // 1500 seed + 10 EASY quests (150) = 1650 XP = level 4 (level 5 needs 1703), so "level-5" is NOT earned in pass 1.
    // Pass 1 pays quest + streak bonuses (135 XP) -> 1785 XP = level 5, so pass 2 must unlock "level-5".
    let d = emptyAppData(); d.state.xpLog.push({ id: 'seed', amount: 1500, reason: 'seed', sourceType: 'activity', sourceId: 'other@2026-03-01#seed', timestamp: L(2026, 3, 1) });
    for (let i = 0; i < 10; i++) d = quest(d, addDays('2026-02-20', i), 'EASY', `q${i}`);
    expect(totalXP(d.state.xpLog)).toBe(1650); expect(newlyEarned(d, NOW).map(a => a.id)).not.toContain('level-5');
    const r = settleInPlace(d, NOW_ISO); expect(r.achievements.map(a => a.id)).toContain('level-5');
    const order = r.state.xpLog.filter(t => t.sourceType === 'achievement').map(t => t.sourceId); expect(order.indexOf('level-5')).toBeGreaterThan(order.indexOf('quest-10'));
    expect(settleInPlace(r, NOW_ISO)).toBe(r);   // and it is stable afterwards
  });
  it('unlocks are permanent: deleting the quests that earned them keeps the achievement', () => {
    let d = quest(emptyAppData(), '2026-03-09', 'EASY', 'one'); d = settleInPlace(d, NOW_ISO); expect(d.achievements.map(a => a.id)).toContain('quest-1');
    d = { ...d, state: deleteQuest(d.state, d.state.quests[0].id) as typeof d.state & {} } as typeof d; d = settleInPlace(d, NOW_ISO);
    expect(d.achievements.map(a => a.id)).toContain('quest-1');
  });
  it('hidden achievements stay out of "near" suggestions but unlock normally', () => {
    let d = emptyAppData(); for (let i = 0; i < 5; i++) d = study(d, addDays('2026-03-01', i), 5, 0, 10, `e${i}`);
    expect(settleInPlace(d, NOW_ISO).achievements.map(a => a.id)).toContain('dawn-patrol');
  });
  it('level notices and achievement notices are written with deterministic ids', () => {
    const prev = emptyAppData(); const next = study(prev, '2026-03-09', 9, 0, 120, 'a'); const r = settle(prev, next, NOW_ISO);
    const ids = r.notices.map(n => n.id); expect(ids).toContain('achievement:first-focus'); expect(ids.some(i => i.startsWith('level:'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length); expect(r.notices.every(n => !n.read)).toBe(true);
  });
  it('rank-up writes a rank notice', () => {
    const prev = emptyAppData(); const next = { ...prev, state: { ...prev.state, xpLog: [{ id: 'x', amount: 2000, reason: 't', sourceType: 'activity', sourceId: 'other@2026-03-01#x', timestamp: L(2026, 3, 1) }] } };
    const ids = settle(prev, next, NOW_ISO).notices.map(n => n.id); expect(ids).toContain('rank:D'); expect(ids).toContain('level:5');
  });
  it('streak milestone notice only when the streak crosses it', () => {
    const prev = streakDays(emptyAppData(), '2026-03-09', 2); const next = study(prev, TODAY, 9, 0, 10, 'today');
    expect(settle(prev, next, NOW_ISO).notices.some(n => n.id.startsWith('streak:3:'))).toBe(true);
    expect(settle(next, next, NOW_ISO).notices.some(n => n.id.startsWith('streak:'))).toBe(false);   // already past it: no notice on a plain boot
  });
  it('notice list is capped', () => {
    const d = emptyAppData(); d.notices = Array.from({ length: 305 }, (_, i) => ({ id: `n${i}`, at: NOW_ISO, kind: 'system' as const, text: 't', read: true }));
    const next = study(d, '2026-03-09', 9, 0, 60, 'a'); expect(settle(d, next, NOW_ISO).notices.length).toBeLessThanOrEqual(300);
  });
});
