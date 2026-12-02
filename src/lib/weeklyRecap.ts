import type { DailyContribution } from './contrib';
import { addDays, parseDayKey } from './dates';

export interface WeeklyPoint { date: string; studyMs: number; active: boolean }
export interface WeeklyRecapMetrics {
  days: WeeklyPoint[];
  currentMs: number;
  previousMs: number;
  changeMs: number;
  changePercent: number | null;
  activeDays: number;
  bestDay: WeeklyPoint | null;
}

/** Seven local calendar days ending today, compared with the previous seven days. Derived only from canonical contributions. */
export function weeklyRecap(daily: Record<string, DailyContribution>, today: string): WeeklyRecapMetrics {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(today, index - 6); const record = daily[date];
    return { date, studyMs: Math.max(0, record?.studyMs ?? 0), active: !!record?.active };
  });
  const previousMs = Array.from({ length: 7 }, (_, index) => Math.max(0, daily[addDays(today, index - 13)]?.studyMs ?? 0)).reduce((sum, value) => sum + value, 0);
  const currentMs = days.reduce((sum, day) => sum + day.studyMs, 0);
  const bestDay = days.filter(day => day.studyMs > 0).sort((a, b) => b.studyMs - a.studyMs || a.date.localeCompare(b.date))[0] ?? null;
  const changeMs = currentMs - previousMs;
  return { days, currentMs, previousMs, changeMs, changePercent: previousMs > 0 ? Math.round(changeMs / previousMs * 100) : null,
    activeDays: days.filter(day => day.active).length, bestDay };
}

export function weeklyDayLabel(date: string, locale?: string): string {
  return parseDayKey(date).toLocaleDateString(locale, { weekday: 'short' });
}

/** True only when progress crosses from below the configured threshold to at/above it. */
export function crossedDailyGoal(previousMs: number | null, currentMs: number, goalMinutes: number): boolean {
  if (previousMs === null || !Number.isFinite(goalMinutes) || goalMinutes <= 0) return false;
  const threshold = goalMinutes * 60_000;
  return previousMs < threshold && currentMs >= threshold;
}
