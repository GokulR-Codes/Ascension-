import { describe, it, expect } from 'vitest';
import { attributePoints, attributeLevel, attributeLevels, ATTRIBUTES, MAX_ATTRIBUTE_LEVEL } from './attributes';
import { deleteActivity } from './activities';
import { emptyAppData, study, act, quest, NOW } from './fixtures';

describe('attribute points are derived from real records', () => {
  it('empty data gives all zeros and level 1', () => {
    expect(attributePoints(emptyAppData(), NOW)).toEqual({ intellect: 0, discipline: 0, focus: 0, endurance: 0, vitality: 0 });
    expect(attributeLevels(emptyAppData(), NOW).every(a => a.level === 1 && a.pct === 0)).toBe(true);
  });
  it('study XP -> intellect; quest XP -> discipline; problems -> focus; exercise -> vitality', () => {
    let d = emptyAppData(); d = study(d, '2026-03-09', 9, 0, 20);   // 20 XP, under the 25 min focus bar
    d = quest(d, '2026-03-09', 'HARD'); d = act(d, '2026-03-09', 'problems', 10); d = act(d, '2026-03-09', 'exercise', 40);
    const p = attributePoints(d, NOW);
    expect(p.intellect).toBe(20); expect(p.discipline).toBe(75); expect(p.vitality).toBe(20); expect(p.focus).toBe(40);
  });
  it('reading and coding count as intellect, "other" as discipline', () => {
    let d = emptyAppData(); d = act(d, '2026-03-09', 'reading', 60); d = act(d, '2026-03-09', 'coding', 30); d = act(d, '2026-03-09', 'other', 5);
    const p = attributePoints(d, NOW); expect(p.intellect).toBe(30 + 30); expect(p.discipline).toBe(10);
  });
  it('focus: +10 per session of 25+ min (24 min does not count)', () => {
    let d = study(emptyAppData(), '2026-03-09', 9, 0, 24, 'a'); expect(attributePoints(d, NOW).focus).toBe(0);
    d = study(d, '2026-03-09', 11, 0, 25, 'b'); expect(attributePoints(d, NOW).focus).toBe(10);
  });
  it('endurance: 4 per active day + 10 per 90+ min session', () => {
    let d = study(emptyAppData(), '2026-03-08', 9, 0, 90, 'a'); d = study(d, '2026-03-09', 9, 0, 89, 'b');
    expect(attributePoints(d, NOW).endurance).toBe(4 * 2 + 10);
  });
  it('deleting an activity does not lower vitality (XP ledger is permanent)', () => {
    let d = act(emptyAppData(), '2026-03-09', 'exercise', 60); const before = attributePoints(d, NOW).vitality;
    d = deleteActivity(d, d.activities[0].id); expect(attributePoints(d, NOW).vitality).toBe(before);
  });
  it('achievement bonus XP never counts toward attributes', () => {
    const d = emptyAppData(); d.state.xpLog.push({ id: 'x', amount: 500, reason: 'a', sourceType: 'achievement', sourceId: 'hours-1', timestamp: new Date(NOW).toISOString() });
    expect(Object.values(attributePoints(d, NOW)).every(v => v === 0)).toBe(true);
  });
});
describe('attribute levels', () => {
  const def = ATTRIBUTES.find(a => a.id === 'intellect')!;   // base 60
  it('level = 1 + floor(sqrt(points / base))', () => {
    expect(attributeLevel(def, 0).level).toBe(1); expect(attributeLevel(def, 59).level).toBe(1); expect(attributeLevel(def, 60).level).toBe(2);
    expect(attributeLevel(def, 239).level).toBe(2); expect(attributeLevel(def, 240).level).toBe(3);
  });
  it('progress inside a level', () => { const a = attributeLevel(def, 150); expect(a).toMatchObject({ level: 2, into: 90, needed: 180 }); expect(a.pct).toBeCloseTo(50, 5); });
  it('is capped and never goes beyond 100%', () => { const a = attributeLevel(def, 1e12); expect(a.level).toBe(MAX_ATTRIBUTE_LEVEL); expect(a.pct).toBe(100); });
  it('ignores negative or fractional input', () => { expect(attributeLevel(def, -5).points).toBe(0); expect(attributeLevel(def, 60.9).points).toBe(60); });
});
