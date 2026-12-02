// Contribution engine. EVERYTHING here is derived from real records: study sessions (and the live one), manual activities and
// quest completions. There is no stored "streak" or "score"; delete a record and the graph changes.
import type { AppData } from './schema';
import { kindOf } from './activities';
import { allSegments, splitByLocalDay, questSpans, OTHER_CATEGORY_ID, Span } from './timer';
import { dayKey, addDays, diffDays, parseDayKey, weekStart, MIN_MS } from './dates';

/** A day counts as ACTIVE if it has at least 5 min of study, or any logged activity, or any finished quest. */
export const ACTIVE_MIN_STUDY_MS = 5 * MIN_MS;
/** score = study minutes / 15 + non-study activities + 2 x quests. Level thresholds (absolute, not relative to your history): */
export const LEVEL_THRESHOLDS = [0, 2, 4, 8] as const;      // level 1: score < 2 (<30 min study), 2: 2-4, 3: 4-8, 4: 8+ (2 h+)
export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

export interface DailyContribution {
  date: string; studyMs: number; sessions: number; activities: number; studyActivityMs: number; quests: number; xp: number;
  score: number; active: boolean; level: IntensityLevel;
}
const blank = (date: string): DailyContribution => ({ date, studyMs: 0, sessions: 0, activities: 0, studyActivityMs: 0, quests: 0, xp: 0, score: 0, active: false, level: 0 });
export function levelForScore(score: number, active: boolean): IntensityLevel {
  if (!active) return 0; if (score < LEVEL_THRESHOLDS[1]) return 1; if (score < LEVEL_THRESHOLDS[2]) return 2; if (score < LEVEL_THRESHOLDS[3]) return 3; return 4;
}

/** One record per day that has anything in it. */
export function buildDaily(d: AppData, nowMs: number): Record<string, DailyContribution> {
  const out: Record<string, DailyContribution> = {}; const get = (k: string) => (out[k] ??= blank(k));
  // study: timer segments (finished + live), split at local midnight
  for (const [k, ms] of Object.entries(splitByLocalDay(allSegments(d.timer, nowMs)))) get(k).studyMs += ms;
  for (const s of d.timer.sessions) for (const k of Object.keys(splitByLocalDay(s.segments.map(([a, b]) => [Date.parse(a), Date.parse(b)] as Span)))) get(k).sessions++;
  // activities
  const studyActs: Record<string, number> = {};
  for (const a of d.activities) {
    const r = get(a.date); r.activities++; const k = kindOf(a.kind);
    if (k.countsAsStudy && k.unit === 'minutes') { r.studyMs += a.value * MIN_MS; r.studyActivityMs += a.value * MIN_MS; studyActs[a.date] = (studyActs[a.date] ?? 0) + 1; }
  }
  // quests
  for (const c of d.state.completions) get(c.date).quests++;
  // xp per local day
  for (const t of d.state.xpLog) get(dayKey(Date.parse(t.timestamp))).xp += t.amount;
  for (const r of Object.values(out)) {
    // study-type activities already count through their minutes in studyMs, so they are not also counted as an activity point
    r.score = r.studyMs / MIN_MS / 15 + (r.activities - (studyActs[r.date] ?? 0)) + 2 * r.quests;
    r.active = r.studyMs >= ACTIVE_MIN_STUDY_MS || r.activities > 0 || r.quests > 0;
    r.level = levelForScore(r.score, r.active);
  }
  return out;
}

// ---------------------------------------------------------------- streaks
export interface Streaks { current: number; longest: number; currentStart: string | null; longestStart: string | null; longestEnd: string | null; activeDays: number; lastActive: string | null; atRisk: boolean }
/**
 * Current streak = consecutive active days ending today, or ending yesterday if today has no activity yet (the day is not over,
 * so the streak is "at risk" rather than broken). Longest streak = longest run of consecutive active days ever recorded.
 */
export function computeStreaks(daily: Record<string, DailyContribution>, today: string): Streaks {
  const days = Object.values(daily).filter(r => r.active).map(r => r.date).sort();
  let longest = 0, lStart: string | null = null, lEnd: string | null = null, run = 0, runStart: string | null = null;
  for (let i = 0; i < days.length; i++) {
    if (i > 0 && diffDays(days[i - 1], days[i]) === 1) run++; else { run = 1; runStart = days[i]; }
    if (run > longest) { longest = run; lStart = runStart; lEnd = days[i]; }
  }
  const set = new Set(days); const todayActive = set.has(today);
  let cur = 0, curStart: string | null = null; let k = todayActive ? today : addDays(today, -1);
  while (set.has(k)) { cur++; curStart = k; k = addDays(k, -1); }
  return { current: cur, longest, currentStart: curStart, longestStart: lStart, longestEnd: lEnd, activeDays: days.length, lastActive: days[days.length - 1] ?? null, atRisk: cur > 0 && !todayActive };
}

// ---------------------------------------------------------------- 365-day heatmap
export type GoalBand = 'green' | 'yellow' | 'grey' | 'red' | 'neutral';
export interface HeatCell { date: string; level: IntensityLevel; inRange: boolean; future: boolean; studyMs: number; activities: number; quests: number; xp: number; score: number; goalMinutes: number | null; goalPercent: number | null; goalBand: GoalBand }
export interface Heatmap { weeks: HeatCell[][]; months: { col: number; label: string }[]; from: string; to: string; days: number; activeDays: number; studyMs: number; activities: number; quests: number; xp: number }
/** `days` (default 365) ending today, laid out in Monday-first week columns like GitHub's graph. */
export function buildHeatmap(daily: Record<string, DailyContribution>, today: string, days = 365, goalForDate?: (date: string) => number | null): Heatmap {
  const from = addDays(today, -(days - 1)); const gridStart = weekStart(from);
  const weeks: HeatCell[][] = []; const totals = { activeDays: 0, studyMs: 0, activities: 0, quests: 0, xp: 0 };
  const cols = Math.floor(diffDays(gridStart, today) / 7) + 1;
  for (let w = 0; w < cols; w++) {
    const col: HeatCell[] = [];
    for (let r = 0; r < 7; r++) {
      const date = addDays(gridStart, w * 7 + r); const inRange = date >= from && date <= today; const rec = daily[date];
      const studyMs = inRange && rec ? rec.studyMs : 0;
      const goalMinutes = inRange && goalForDate ? goalForDate(date) : null;
      const goalPercent = goalMinutes && goalMinutes > 0 ? studyMs / (goalMinutes * MIN_MS) * 100 : null;
      const goalBand: GoalBand = !inRange || date === today && studyMs === 0 ? 'neutral' : date < today && studyMs === 0 ? 'red' : goalMinutes === null ? 'neutral' : goalPercent! >= 100 ? 'green' : goalPercent! > 50 ? 'yellow' : 'grey';
      col.push({ date, inRange, future: date > today, level: inRange && rec ? rec.level : 0, studyMs, activities: inRange && rec ? rec.activities : 0, quests: inRange && rec ? rec.quests : 0, xp: inRange && rec ? rec.xp : 0, score: inRange && rec ? rec.score : 0, goalMinutes, goalPercent, goalBand });
      if (inRange && rec) { if (rec.active) totals.activeDays++; totals.studyMs += rec.studyMs; totals.activities += rec.activities; totals.quests += rec.quests; totals.xp += rec.xp; }
    }
    weeks.push(col);
  }
  const months: { col: number; label: string }[] = []; let lastM = -1;
  weeks.forEach((col, i) => { const first = col.find(c => c.inRange); if (!first) return; const m = parseDayKey(first.date).getMonth(); if (m !== lastM) { months.push({ col: i, label: parseDayKey(first.date).toLocaleDateString(undefined, { month: 'short' }) }); lastM = m; } });
  return { weeks, months, from, to: today, days, ...totals };
}

// ---------------------------------------------------------------- one day in detail
export interface DayDetail {
  date: string; summary: DailyContribution;
  /** One row per (session, quest): a session that switched quest part-way shows one row per quest with only that quest's time on this day. `key` is unique per row; `switched` marks the split rows. */
  sessions: { id: string; key: string; categoryId: string; startTime: string; ms: number; notes: string; xp: number; live: boolean; switched: boolean }[];
  activities: AppData['activities']; quests: AppData['state']['completions']; xp: AppData['state']['xpLog'];
}
export function dayDetails(d: AppData, date: string, nowMs: number): DayDetail {
  const summary = buildDaily(d, nowMs)[date] ?? blank(date);
  const sessions: DayDetail['sessions'] = [];
  const known = new Set(d.timer.categories.map(c => c.id)); const fix = (id: string) => (known.has(id) ? id : OTHER_CATEGORY_ID);
  /** Time on `date` per quest for one session; the first quest's row keeps the plain session id, so unswitched sessions look exactly as before. */
  const rows = (id: string, base: string, switches: { at: string; categoryId: string }[] | undefined, segs: Span[], startTime: string, notes: string, xp: number, live: boolean) => {
    const by = new Map<string, Span[]>(); for (const q of questSpans(base, switches, segs)) { const c = fix(q.categoryId); (by.get(c) ?? by.set(c, []).get(c)!).push(q.span); }
    const switched = !!switches?.length && by.size > 1; let first = true;
    for (const [categoryId, spans] of by) { const ms = splitByLocalDay(spans)[date]; if (!ms) continue; sessions.push({ id, key: first && !switched ? id : `${id}:${categoryId}`, categoryId, startTime, ms, notes, xp: first ? xp : 0, live, switched }); first = false; }
  };
  for (const s of d.timer.sessions) rows(s.id, s.categoryId, s.switches, s.segments.map(([a, b]) => [Date.parse(a), Date.parse(b)] as Span), s.startTime, s.notes, s.xpAwarded, false);
  if (d.timer.active) { const a = d.timer.active; rows(a.id, a.categoryId, a.switches, allSegments({ ...d.timer, sessions: [] }, nowMs), a.startedAt, a.notes, 0, true); }
  sessions.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  return { date, summary, sessions, activities: d.activities.filter(a => a.date === date), quests: d.state.completions.filter(c => c.date === date), xp: d.state.xpLog.filter(t => dayKey(Date.parse(t.timestamp)) === date) };
}
export const todayKeyOf = (nowMs: number) => dayKey(nowMs);
