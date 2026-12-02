import type { AppData } from './schema';
import { buildDaily, computeStreaks } from './contrib';
import { addDays, dayKey } from './dates';
import { levelInfo, rankFor, totalXP } from './engine';
import { goalForDate } from './settings';
import { formatDuration } from './timer';
import { questStats } from './timer';

export type GoalBandCount = { green: number; yellow: number; grey: number; red: number };
export interface SummaryMetrics {
  eligible: boolean; sessionCount: number; totalStudyMs: number; bestDay: { date: string; ms: number } | null;
  longestStreak: number; streakStart: string | null; streakEnd: string | null;
  topQuests: { id: string; name: string; ms: number }[]; goalBands: GoalBandCount;
  averageSessionMs: number; bestTime: string | null; level: number; xp: number; nextLevelXp: number | null;
  rank: string; achievements: number; weekly: { date: string; ms: number }[];
  categories: { id: string; name: string; ms: number }[]; daysByGoal: { date: string; band: keyof GoalBandCount; ms: number }[];
  timeHeat: { weekday: number; bucket: number; count: number }[];
}
const bandFor = (ms: number, goal: number | null, past: boolean): keyof GoalBandCount | null => {
  if (!past) return null;
  if (ms <= 0) return 'red';
  if (goal === null || goal <= 0) return null;
  const p = ms / (goal * 60_000);
  return p >= 1 ? 'green' : p > .5 ? 'yellow' : 'grey';
};
const hourLabel = (hour: number) => hour < 5 ? 'Late night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 21 ? 'Evening' : 'Night';

/** Derived, read-only summary metrics. Uses the app's canonical daily/session attribution and never writes to the save. */
export function buildSummary(d: AppData, nowMs = Date.now()): SummaryMetrics {
  const today = dayKey(nowMs), daily = buildDaily(d, nowMs), records = Object.values(daily);
  const sessionCount = d.timer.sessions.length;
  const totalStudyMs = records.reduce((n, r) => n + r.studyMs, 0);
  const best = records.filter(r => r.studyMs > 0).sort((a, b) => b.studyMs - a.studyMs || a.date.localeCompare(b.date))[0];
  const streak = computeStreaks(daily, today);
  const sessions = d.timer.sessions;
  const averageSessionMs = sessions.length ? sessions.reduce((n, s) => n + Math.max(0, s.activeDuration) * 1000, 0) / sessions.length : 0;
  const times = new Map<string, number>();
  const heatCounts = new Map<string, number>();
  for (const s of sessions) {
    const dt = new Date(s.startTime), h = dt.getHours(); const bucket = hourLabel(h); times.set(bucket, (times.get(bucket) ?? 0) + Math.max(0, s.activeDuration));
    const slot = Math.min(5, Math.floor(h / 4)); const k = `${dt.getDay()}|${slot}`; heatCounts.set(k, (heatCounts.get(k) ?? 0) + 1);
  }
  const timeHeat = Array.from({ length: 42 }, (_, i) => { const weekday = Math.floor(i / 6), bucket = i % 6; return { weekday, bucket, count: heatCounts.get(`${weekday}|${bucket}`) ?? 0 }; });
  const bestTime = [...times].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const qstats = questStats(d.timer, nowMs);
  const categories = d.timer.categories.map(c => ({ id: c.id, name: c.id === 'other' ? 'General' : c.name, ms: qstats.find(q => q.id === c.id)?.allMs ?? 0 }));
  const topQuests = categories.filter(c => c.ms > 0).sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name)).slice(0, 5);
  const goalBands: GoalBandCount = { green: 0, yellow: 0, grey: 0, red: 0 };
  const daysByGoal: SummaryMetrics['daysByGoal'] = [];
  const knownDates = [...records.map(r => r.date), ...d.settings.dailyGoalHistory.map(x => x.date)].filter(x => x < today).sort();
  const goalStart = knownDates.length ? (knownDates[0] < addDays(today, -4000) ? addDays(today, -4000) : knownDates[0]) : today;
  if (knownDates.length) for (let date = goalStart; date < today; date = addDays(date, 1)) {
    const goal = goalForDate(d.settings, date); if (goal === null) continue;
    const ms = daily[date]?.studyMs ?? 0; const band = bandFor(ms, goal, true);
    if (band) { goalBands[band]++; daysByGoal.push({ date, band, ms }); }
  }
  const weekly = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(nowMs); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - (6 - i));
    const key = dayKey(date.getTime()); return { date: key, ms: daily[key]?.studyMs ?? 0 };
  });
  const xp = totalXP(d.state.xpLog), level = levelInfo(xp);
  return { eligible: level.level >= 5 && sessionCount >= 3, sessionCount, totalStudyMs, bestDay: best ? { date: best.date, ms: best.studyMs } : null,
    longestStreak: streak.longest, streakStart: streak.longestStart, streakEnd: streak.longestEnd, topQuests, goalBands,
    averageSessionMs, bestTime, level: level.level, xp, nextLevelXp: xp + level.xpNeeded - level.xpInto, rank: rankFor(level.level).id,
    achievements: d.achievements.length, weekly, categories, daysByGoal, timeHeat };
}
export const summaryDuration = (ms: number) => formatDuration(ms);
export function newlyUnlockedSummaryInsights(previousLevel: number, currentLevel: number) {
  return [
    { level: 6, name: 'the weekly study trend' },
    { level: 7, name: 'the mission comparison' },
    { level: 8, name: 'the time-of-day heatmap' },
  ].filter(x => previousLevel < x.level && currentLevel >= x.level).map(x => x.name);
}
export function summaryNarration(name: string, m: SummaryMetrics, newInsights: string[] = []) {
  const best = m.bestDay ? ` Your strongest study day was ${new Date(`${m.bestDay.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, with ${formatDuration(m.bestDay.ms)}.` : '';
  const unlocks = newInsights.length ? ` New Archive insight${newInsights.length > 1 ? 's' : ''} unlocked: ${newInsights.join(', ')}.` : '';
  return `${name}, your Archive summary is ready. You have recorded ${formatDuration(m.totalStudyMs)} of study across ${m.sessionCount} sessions, reached level ${m.level} in the ${m.rank} rank, and unlocked ${m.achievements} achievements.${best}${unlocks}`;
}
