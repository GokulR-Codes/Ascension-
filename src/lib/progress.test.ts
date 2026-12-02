import { describe, it, expect } from 'vitest';
import { detectProgress } from './progress';
import { settle } from './progression';
import { emptyAppData, study, quest, NOW_ISO } from './fixtures';
import { startSession, endSession } from './timer';
import { L, testTimer } from './testkit';

describe('detectProgress', () => {
  it('nothing changed -> no events', () => { const d = emptyAppData(); expect(detectProgress(d, d)).toEqual([]); });
  it('the XP event reports only what the action earned; achievement bonuses are separate events', () => {
    const prev = emptyAppData(); const next = settle(prev, quest(prev, '2026-03-10', 'NORMAL', 'q'), NOW_ISO);
    const ev = detectProgress(prev, next);
    expect(ev.find(e => e.kind === 'xp')).toEqual({ kind: 'xp', amount: 35 });
    expect(ev.filter(e => e.kind === 'achievement').map(e => (e as { id: string }).id)).toContain('quest-1');
  });
  it('level and rank events are based on total XP including bonuses', () => {
    const prev = emptyAppData(); const next = { ...prev, state: { ...prev.state, xpLog: [{ id: 'x', amount: 1800, reason: 't', sourceType: 'activity', sourceId: 'other@2026-03-01#x', timestamp: L(2026, 3, 1) }] } };
    const ev = detectProgress(prev, next); expect(ev.map(e => e.kind)).toEqual(['xp', 'level', 'rank']);
  });
  it('an achievement unlocked without other XP still produces an event', () => {
    const prev = emptyAppData(); const next = { ...prev, achievements: [{ id: 'hours-1', unlockedAt: NOW_ISO }], state: { ...prev.state, xpLog: [{ id: 'b', amount: 25, reason: 'a', sourceType: 'achievement', sourceId: 'hours-1', timestamp: NOW_ISO }] } };
    expect(detectProgress(prev, next).map(e => e.kind)).toEqual(['achievement']);
  });
});
describe('very short sessions do not earn achievements', () => {
  it('a 10-second session pays no XP and does not unlock First Focus', () => {
    let d = emptyAppData(); const t = startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'blip' }, L(2026, 3, 10, 9, 0, 0));
    const e = endSession({ timer: t, game: d.state }, L(2026, 3, 10, 9, 0, 10)); d = { ...d, timer: e.timer, state: { ...d.state, ...e.game } };
    expect(d.timer.sessions).toHaveLength(1); const r = settle(emptyAppData(), d, NOW_ISO);
    expect(r.achievements.map(a => a.id)).not.toContain('first-focus'); expect(r.state.xpLog).toHaveLength(0);
  });
  it('a 1-minute session counts', () => { expect(settle(emptyAppData(), study(emptyAppData(), '2026-03-09', 9, 0, 1), NOW_ISO).achievements.map(a => a.id)).toContain('first-focus'); });
});
