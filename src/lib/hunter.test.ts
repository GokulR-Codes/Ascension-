import { describe, it, expect } from 'vitest';
import { hunterState, sourceLabel, pulseSource, isFocusing, buildPulse, hunterEvolution, HUNTER_EVOLUTION_TITLES, Pulse } from './hunter';
import type { ActiveSession } from './timer';

const active = (paused = false): ActiveSession => ({ id: 's', categoryId: 'math', mode: 'stopwatch', startTime: '2026-01-01T10:00:00.000Z', events: paused ? [{ type: 'pause', at: '2026-01-01T10:10:00.000Z' }] : [], notes: '' } as unknown as ActiveSession);
const pulse = (kinds: Pulse['kinds']): Pulse => ({ id: 't1', seq: 1, kinds, amount: 10, reason: 'Quest: x', source: 'quest' });
describe('hunter state (derived from real state only)', () => {
  it('idle with no timer and no event', () => expect(hunterState(null, null)).toBe('idle'));
  it('focus only for a saved, running (not paused) session', () => {
    expect(hunterState(active(), null)).toBe('focus'); expect(hunterState(active(true), null)).toBe('idle'); expect(isFocusing(active())).toBe(true); expect(isFocusing(active(true))).toBe(false); expect(isFocusing(null)).toBe(false);
  });
  it('pulse priority: rank > level > achievement > quest > xp, and a pulse beats focus', () => {
    expect(hunterState(null, pulse(['xp', 'level', 'rank']))).toBe('rank'); expect(hunterState(null, pulse(['xp', 'level']))).toBe('level');
    expect(hunterState(null, pulse(['xp', 'achievement']))).toBe('achievement'); expect(hunterState(null, pulse(['xp', 'quest']))).toBe('quest');
    expect(hunterState(active(), pulse(['xp']))).toBe('xp'); expect(hunterState(null, pulse(['study']))).toBe('xp');
  });
  it('source labels keep achievement bonus separate from study effort', () => {
    expect(sourceLabel('achievement')).toBe('Achievement bonus'); expect(sourceLabel('study')).toBe('Study session'); expect(sourceLabel('quest')).toBe('Mission'); expect(sourceLabel('activity')).toBe('Hunter record'); expect(sourceLabel('zzz')).toBe('Other');
    expect(pulseSource('zzz')).toBe('other'); expect(pulseSource('study')).toBe('study');
  });
  it('buildPulse: nothing earned -> null; identity is the newest NEW transaction id', () => {
    const t = (id: string, amount: number, sourceType: string) => ({ id, amount, reason: sourceType + ' r', sourceType });
    expect(buildPulse([t('a', 5, 'quest')], [t('a', 5, 'quest')], [], false, false, 1)).toBeNull();
    const p = buildPulse([t('a', 5, 'quest')], [t('a', 5, 'quest'), t('b', 30, 'study'), t('c', 25, 'achievement')], ['ach1'], true, false, 4)!;
    expect(p.id).toBe('b'); expect(p.amount).toBe(30); expect(p.source).toBe('study'); expect(p.kinds).toEqual(['xp', 'study', 'achievement', 'level']); expect(p.seq).toBe(4);
  });
  it('buildPulse: an achievement-only change (no user XP) is labelled as achievement, not study', () => {
    const p = buildPulse([], [{ id: 'z', amount: 25, reason: 'Achievement: x', sourceType: 'achievement' }], ['ach1'], false, false, 1)!;
    expect(p.kinds).toEqual(['achievement']); expect(p.source).toBe('achievement'); expect(p.amount).toBe(0); expect(hunterState(null, p)).toBe('achievement');
  });
});
describe('persistent hunter evolution mapping', () => {
  it('has a distinct title and progression layer for each of the first ten levels', () => {
    const stages = Array.from({ length: 10 }, (_, i) => hunterEvolution(i + 1));
    expect(stages.map(x => x.stage)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(stages.map(x => x.title)).toEqual([...HUNTER_EVOLUTION_TITLES]);
    expect(stages.map(x => x.layers)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(stages.map(x => x.title)).size).toBe(10);
    expect(stages[0].title).toBe('Rookie Scholar'); expect(stages[4].title).toBe('Focus Ranger'); expect(stages[6].title).toBe('Time Samurai');
  });
  it('repeats the ten-stage pattern above level 10 without removing unlocked artwork layers', () => {
    expect(hunterEvolution(11)).toMatchObject({ level: 11, stage: 1, cycle: 2, layers: 10, title: 'Rookie Scholar' });
    expect(hunterEvolution(20)).toMatchObject({ level: 20, stage: 10, cycle: 2, layers: 10 });
    expect(hunterEvolution(21)).toMatchObject({ level: 21, stage: 1, cycle: 3, layers: 10 });
    expect(hunterEvolution(0)).toMatchObject({ level: 1, stage: 1, cycle: 1, layers: 1 });
  });
});
