import { describe, expect, it } from 'vitest';
import { crossedDailyGoal, weeklyRecap } from './weeklyRecap';
import type { DailyContribution } from './contrib';

const day = (studyMs: number, active = studyMs > 0) => ({ studyMs, active } as DailyContribution);

describe('weekly recap (read-only local calendar calculation)', () => {
  it('aggregates the last seven days, active days, previous week and strongest study day', () => {
    const daily = {
      '2026-06-01': day(20 * 60_000), '2026-06-03': day(40 * 60_000), '2026-06-07': day(10 * 60_000),
      '2026-05-25': day(60 * 60_000), '2026-05-31': day(15 * 60_000),
    } as Record<string, DailyContribution>;
    const recap = weeklyRecap(daily, '2026-06-07');
    expect(recap.days.map(d => d.date)).toEqual(['2026-06-01','2026-06-02','2026-06-03','2026-06-04','2026-06-05','2026-06-06','2026-06-07']);
    expect(recap.currentMs).toBe(70 * 60_000); expect(recap.previousMs).toBe(75 * 60_000);
    expect(recap.changeMs).toBe(-5 * 60_000); expect(recap.changePercent).toBe(-7);
    expect(recap.activeDays).toBe(3); expect(recap.bestDay?.date).toBe('2026-06-03');
  });
  it('does not invent a percentage change when the previous week has no study', () => {
    const recap = weeklyRecap({ '2026-06-07': day(30 * 60_000) } as Record<string, DailyContribution>, '2026-06-07');
    expect(recap.previousMs).toBe(0); expect(recap.changePercent).toBeNull(); expect(recap.activeDays).toBe(1);
  });
});

describe('daily goal crossing', () => {
  it('fires once at the threshold and not for an already-complete goal or a missed target', () => {
    expect(crossedDailyGoal(29 * 60_000, 30 * 60_000, 30)).toBe(true);
    expect(crossedDailyGoal(30 * 60_000, 31 * 60_000, 30)).toBe(false);
    expect(crossedDailyGoal(20 * 60_000, 29 * 60_000, 30)).toBe(false);
    expect(crossedDailyGoal(null, 35 * 60_000, 30)).toBe(false);
  });
});
