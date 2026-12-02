import { describe, it, expect } from 'vitest';
import { dayPoints, weekPoints, categoryBreakdown, xpBySource, weekdayAverages, summarize, buildAnalytics } from './analytics';
import { buildDaily } from './contrib';
import { addDays } from './dates';
import { emptyAppData, NOW, TODAY, study, quest, act } from './fixtures';

const sample = () => {
  let d = emptyAppData();
  d = study(d, TODAY, 9, 0, 60, 's1', 'math');                       // Tue 10 Mar: 60 min Maths
  d = study(d, addDays(TODAY, -1), 9, 0, 30, 's2', 'programming');  // Mon 9 Mar: 30 min Programming
  d = study(d, addDays(TODAY, -8), 9, 0, 45, 's3', 'math');         // Mon 2 Mar (previous week)
  d = quest(d, addDays(TODAY, -1), 'NORMAL', 'q'); d = act(d, TODAY, 'exercise', 20);
  return d;
};
describe('analytics', () => {
  const d = sample(), daily = buildDaily(d, NOW);
  it('dayPoints: one point per day, oldest first, zeros for gaps', () => {
    const p = dayPoints(daily, TODAY, 7); expect(p).toHaveLength(7); expect(p[6].date).toBe(TODAY); expect(p[0].date).toBe(addDays(TODAY, -6));
    expect(p[6].minutes).toBeGreaterThanOrEqual(60); expect(p[5].minutes).toBe(30); expect(p[2].minutes).toBe(0); expect(p[2].active).toBe(false);
  });
  it('weekPoints: Monday-first weeks, current week last, totals agree with the days', () => {
    const w = weekPoints(daily, TODAY, 2); expect(w).toHaveLength(2); expect(w[1].weekStart).toBe('2026-03-09'); expect(w[0].weekStart).toBe('2026-03-02');
    expect(w[0].minutes).toBe(45); expect(w[1].minutes).toBe(dayPoints(daily, TODAY, 2).reduce((a, p) => a + p.minutes, 0));
    expect(w[1].activeDays).toBe(2);
  });
  it('categoryBreakdown: minutes per category inside the range only, shares sum to 1', () => {
    const c = categoryBreakdown(d, NOW, addDays(TODAY, -6), TODAY); expect(c.map(x => x.id)).toEqual(['math', 'programming']); expect(c[0].value).toBe(60); expect(c[1].value).toBe(30);
    expect(c.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1); expect(categoryBreakdown(d, NOW, addDays(TODAY, -30), TODAY)[0].value).toBe(105);
    expect(categoryBreakdown(emptyAppData(), NOW, TODAY, TODAY)).toEqual([]);
  });
  it('categoryBreakdown: a deleted category falls back to Other', () => {
    const x = { ...d, timer: { ...d.timer, categories: d.timer.categories.filter(c => c.id !== 'math') } };
    const c = categoryBreakdown(x, NOW, addDays(TODAY, -6), TODAY); expect(c.find(s => s.id === 'other')?.value).toBe(60);
  });
  it('xpBySource groups by source and equals the ledger total in range', () => {
    const s = xpBySource(d, addDays(TODAY, -30), TODAY); const ledger = d.state.xpLog.reduce((a, t) => a + t.amount, 0);
    expect(s.reduce((a, x) => a + x.value, 0)).toBe(ledger); expect(s.map(x => x.name)).toContain('Study sessions'); expect(s.map(x => x.name)).toContain('Missions');
  });
  it('weekdayAverages: Monday first; averages count empty days', () => {
    const a = weekdayAverages(daily, TODAY, 14); expect(a.map(x => x.day)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(a[0].minutes).toBe(37.5);       // Mondays in range: 2 Mar (45) and 9 Mar (30)
    expect(a[2].minutes).toBe(0);
  });
  it('summarize: totals, best day and change vs the previous period', () => {
    const s = summarize(daily, TODAY, 7); expect(s.minutes).toBeGreaterThanOrEqual(90); expect(s.sessions).toBe(2); expect(s.quests).toBe(1); expect(s.activeDays).toBe(2);
    expect(s.bestDay?.date).toBe(TODAY); expect(s.previousMinutes).toBe(45); expect(s.deltaPct).toBe(Math.round(((s.minutes - 45) / 45) * 100));
    const e = summarize(buildDaily(emptyAppData(), NOW), TODAY, 7); expect(e.minutes).toBe(0); expect(e.deltaPct).toBeNull(); expect(e.bestDay).toBeNull(); expect(e.avgMinutesPerActiveDay).toBe(0);
  });
  it('analytics agree with the contribution engine (single source of truth)', () => {
    const a = buildAnalytics(d, NOW, 30); expect(a.summary.activeDays).toBe(Object.values(daily).filter(r => r.active && r.date >= a.from).length);
    expect(a.points).toHaveLength(30); expect(a.weeks).toHaveLength(8); expect(buildAnalytics(d, NOW, 90).weeks).toHaveLength(13);
  });
});
