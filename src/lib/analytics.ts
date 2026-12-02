// Analytics: pure calculations over records (never stored). Everything derives from `buildDaily` (contrib.ts), study sessions and the XP ledger,
// so these numbers always agree with the contribution graph.
import type { AppData } from './schema';
import { buildDaily, DailyContribution } from './contrib';
import { splitByLocalDay, allQuestSpans, questName, Span } from './timer';
import { addDays, dayKey, diffDays, weekStart, weekdayOf, MIN_MS } from './dates';

export type RangeDays = 7 | 30 | 90;
export const RANGES: RangeDays[] = [7, 30, 90];
type Daily = Record<string, DailyContribution>;
const mins = (ms: number) => Math.round((ms / MIN_MS) * 10) / 10;

export interface DayPoint { date: string; minutes: number; xp: number; active: boolean }
/** One point per calendar day, oldest first, ending today. Days without records are zeros (so gaps are visible). */
export function dayPoints(daily: Daily, today: string, days: number): DayPoint[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - (days - 1)); const r = daily[date];
    return { date, minutes: r ? mins(r.studyMs) : 0, xp: r?.xp ?? 0, active: !!r?.active };
  });
}

export interface WeekPoint { weekStart: string; minutes: number; xp: number; activeDays: number }
/** The last `weeks` Monday-first calendar weeks, the current (partial) week last. */
export function weekPoints(daily: Daily, today: string, weeks: number): WeekPoint[] {
  const first = addDays(weekStart(today), -7 * (weeks - 1)); const out: WeekPoint[] = [];
  for (let w = 0; w < weeks; w++) {
    const ws = addDays(first, 7 * w); let ms = 0, xp = 0, act = 0;
    for (let i = 0; i < 7; i++) { const r = daily[addDays(ws, i)]; if (r) { ms += r.studyMs; xp += r.xp; if (r.active) act++; } }
    out.push({ weekStart: ws, minutes: mins(ms), xp, activeDays: act });
  }
  return out;
}

export interface Slice { id: string; name: string; value: number; share: number }
const slices = (m: Map<string, { name: string; value: number }>): Slice[] => {
  const total = [...m.values()].reduce((a, b) => a + b.value, 0);
  return [...m.entries()].map(([id, v]) => ({ id, name: v.name, value: Math.round(v.value * 10) / 10, share: total ? v.value / total : 0 })).filter(s => s.value > 0).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
};
/** Study minutes per category for timer sessions (and the live one) whose study time falls in [from, to] (local day keys, inclusive). */
export function categoryBreakdown(d: AppData, nowMs: number, from: string, to: string): Slice[] {
  const names = new Map(d.timer.categories.map(c => [c.id, questName(c)] as const)); const m = new Map<string, { name: string; value: number }>();
  // Quest-aware: a session that switched quest mid-way is split at the switch, so each quest only gets its own minutes.
  const byQuest = new Map<string, Span[]>();
  for (const q of allQuestSpans(d.timer, nowMs)) { const l = byQuest.get(q.categoryId) ?? []; l.push(q.span); byQuest.set(q.categoryId, l); }
  for (const [id, segs] of byQuest) {
    let ms = 0; for (const [k, v] of Object.entries(splitByLocalDay(segs))) if (k >= from && k <= to) ms += v;
    if (ms <= 0) continue;
    m.set(id, { name: names.get(id) ?? questName(null), value: ms / MIN_MS });
  }
  return slices(m);
}

const SOURCE_NAMES: Record<string, string> = { study: 'Study sessions', quest: 'Missions', activity: 'Activities', achievement: 'Achievements' };
/** XP earned per source in [from, to]. Unknown sources are grouped under "Other". */
export function xpBySource(d: AppData, from: string, to: string): Slice[] {
  const m = new Map<string, { name: string; value: number }>();
  for (const t of d.state.xpLog) {
    const k = dayKey(Date.parse(t.timestamp)); if (k < from || k > to) continue;
    const id = SOURCE_NAMES[t.sourceType] ? t.sourceType : 'other'; const cur = m.get(id) ?? { name: SOURCE_NAMES[id] ?? 'Other', value: 0 }; cur.value += t.amount; m.set(id, cur);
  }
  return slices(m);
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
/** Average study minutes for each weekday over the range (every calendar day counts, including empty ones). Monday first. */
export function weekdayAverages(daily: Daily, today: string, days: number): { day: string; minutes: number }[] {
  const sum = new Array(7).fill(0), cnt = new Array(7).fill(0);
  for (let i = 0; i < days; i++) { const k = addDays(today, -i); const w = (weekdayOf(k) + 6) % 7; sum[w] += daily[k]?.studyMs ?? 0; cnt[w]++; }
  return WEEKDAYS.map((day, w) => ({ day, minutes: cnt[w] ? mins(sum[w] / cnt[w]) : 0 }));
}

export interface RangeSummary {
  days: number; minutes: number; xp: number; activeDays: number; sessions: number; quests: number;
  avgMinutesPerActiveDay: number; bestDay: { date: string; minutes: number } | null;
  /** % change of study minutes vs the previous period of the same length; null when the previous period had none. */
  deltaPct: number | null; previousMinutes: number;
}
export function summarize(daily: Daily, today: string, days: number): RangeSummary {
  const tally = (end: string) => {
    let ms = 0, xp = 0, act = 0, ses = 0, q = 0, best: { date: string; minutes: number } | null = null;
    for (let i = 0; i < days; i++) {
      const k = addDays(end, -i), r = daily[k]; if (!r) continue;
      ms += r.studyMs; xp += r.xp; ses += r.sessions; q += r.quests; if (r.active) act++;
      if (r.studyMs > 0 && (!best || r.studyMs / MIN_MS > best.minutes)) best = { date: k, minutes: mins(r.studyMs) };
    }
    return { ms, xp, act, ses, q, best };
  };
  const cur = tally(today), prev = tally(addDays(today, -days));
  return {
    days, minutes: mins(cur.ms), xp: cur.xp, activeDays: cur.act, sessions: cur.ses, quests: cur.q,
    avgMinutesPerActiveDay: cur.act ? Math.round(cur.ms / MIN_MS / cur.act) : 0, bestDay: cur.best,
    deltaPct: prev.ms > 0 ? Math.round(((cur.ms - prev.ms) / prev.ms) * 100) : null, previousMinutes: mins(prev.ms),
  };
}

/** Everything the analytics panel needs, computed once. */
export function buildAnalytics(d: AppData, nowMs: number, days: RangeDays) {
  const today = dayKey(nowMs), daily = buildDaily(d, nowMs), from = addDays(today, -(days - 1));
  return {
    today, from, summary: summarize(daily, today, days), points: dayPoints(daily, today, days), weeks: weekPoints(daily, today, days === 7 ? 4 : days === 30 ? 8 : 13),
    categories: categoryBreakdown(d, nowMs, from, today), sources: xpBySource(d, from, today), weekdays: weekdayAverages(daily, today, days),
  };
}
export const rangeLabel = (a: string, b: string) => `${a} to ${b} (${diffDays(a, b) + 1} days)`;
