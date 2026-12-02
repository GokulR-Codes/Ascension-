import { describe, it, expect } from 'vitest';
import { buildDaily, computeStreaks, buildHeatmap, dayDetails, levelForScore, ACTIVE_MIN_STUDY_MS } from './contrib';
import { emptyAppData, AppData } from './schema';
import { startSession, endSession, pauseSession, resumeSession, switchQuest } from './timer';
import { logActivity, deleteActivity } from './activities';
import { addQuest, finishQuest } from './actions';
import { addDays, weekdayOf } from './dates';
import { L, testTimer } from './testkit';

const MIN = 60_000;
/** Study session on local day (m,d) from h:mi for `mins` minutes. */
const study = (d: AppData, y: number, mo: number, day: number, h: number, mi: number, mins: number, id = `s-${mo}-${day}-${h}`): AppData => {
  const t = startSession({ ...d.timer, categories: testTimer().categories }, { categoryId: 'math', mode: 'stopwatch', id }, L(y, mo, day, h, mi));
  const e = endSession({ timer: t, game: d.state }, new Date(new Date(y, mo - 1, day, h, mi).getTime() + mins * MIN).toISOString());
  return { ...d, timer: e.timer, state: { ...d.state, ...e.game } };
};
const NOW = new Date(2026, 2, 10, 15, 0).getTime();          // 10 March 2026 15:00 local
const TODAY = '2026-03-10';

describe('daily records come only from real data', () => {
  it('empty data -> no days', () => { expect(buildDaily(emptyAppData(), NOW)).toEqual({}); });
  it('aggregates study time, sessions, activities, quests and xp for one day', () => {
    let d = emptyAppData(); d = study(d, 2026, 3, 9, 9, 0, 90); d = study(d, 2026, 3, 9, 14, 0, 30);
    d = logActivity(d, { kind: 'problems', value: 10, date: '2026-03-09' }, L(2026, 3, 9, 20)); d = logActivity(d, { kind: 'exercise', value: 40, date: '2026-03-09' }, L(2026, 3, 9, 21));
    d = addQuest(d, 'q', 'HARD', {}, L(2026, 3, 9, 8)); d = finishQuest(d, d.state.quests[0].id, L(2026, 3, 9, 22));
    const r = buildDaily(d, NOW)['2026-03-09'];
    expect(r).toMatchObject({ studyMs: 120 * MIN, sessions: 2, activities: 2, quests: 1, active: true });
    expect(r.xp).toBe(100 + 40 + 40 + 20 + 75);   // 90min+10 bonus, 30min+10 bonus, 10 problems x4, 40 min exercise x0.5, HARD quest
  });
  it('score: study/15 + non-study activities + 2 per quest', () => {
    let d = emptyAppData(); d = study(d, 2026, 3, 9, 9, 0, 60); d = logActivity(d, { kind: 'problems', value: 3, date: '2026-03-09' }, L(2026, 3, 9, 20));
    d = addQuest(d, 'q', 'EASY', {}, L(2026, 3, 9, 8)); d = finishQuest(d, d.state.quests[0].id, L(2026, 3, 9, 22));
    expect(buildDaily(d, NOW)['2026-03-09'].score).toBeCloseTo(60 / 15 + 1 + 2, 5);
  });
  it('study-type activities add minutes ONCE (not also as an activity point)', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'offline-study', value: 60, date: '2026-03-09' }, L(2026, 3, 9, 20));
    const r = buildDaily(d, NOW)['2026-03-09']; expect(r.studyMs).toBe(60 * MIN); expect(r.activities).toBe(1); expect(r.score).toBeCloseTo(4, 5);
  });
  it('a session across midnight is split between both days and counts as a session on each', () => {
    const d = study(emptyAppData(), 2026, 3, 8, 23, 30, 90);
    const m = buildDaily(d, NOW); expect(m['2026-03-08'].studyMs).toBe(30 * MIN); expect(m['2026-03-09'].studyMs).toBe(60 * MIN); expect(m['2026-03-08'].sessions).toBe(1); expect(m['2026-03-09'].sessions).toBe(1);
  });
  it('pauses are not contributions', () => {
    let t = startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'p' }, L(2026, 3, 9, 9, 0)); t = pauseSession(t, L(2026, 3, 9, 9, 30)); t = resumeSession(t, L(2026, 3, 9, 11, 0));
    const e = endSession({ timer: t, game: emptyAppData().state }, L(2026, 3, 9, 11, 30)); const d = { ...emptyAppData(), timer: e.timer, state: { ...emptyAppData().state, ...e.game } };
    expect(buildDaily(d, NOW)['2026-03-09'].studyMs).toBe(60 * MIN);
  });
  it('the live (running) session counts for today', () => {
    const d = { ...emptyAppData(), timer: startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'live' }, L(2026, 3, 10, 14, 0)) };
    expect(buildDaily(d, NOW)[TODAY].studyMs).toBe(60 * MIN); expect(dayDetails(d, TODAY, NOW).sessions[0]).toMatchObject({ live: true, ms: 60 * MIN });
  });
  it('deleting an activity removes its contribution (graph follows the records)', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'problems', value: 3, date: '2026-03-09' }, L(2026, 3, 9, 20));
    expect(buildDaily(d, NOW)['2026-03-09'].active).toBe(true); d = deleteActivity(d, d.activities[0].id); expect(buildDaily(d, NOW)['2026-03-09']?.active ?? false).toBe(false);
  });
  it('deleting a quest keeps its completion in the graph (history is a record)', () => {
    let d = emptyAppData(); d = addQuest(d, 'q', 'EASY', {}, L(2026, 3, 9, 8)); d = finishQuest(d, d.state.quests[0].id, L(2026, 3, 9, 22)); d = { ...d, state: { ...d.state, quests: [] } };
    expect(buildDaily(d, NOW)['2026-03-09'].quests).toBe(1);
  });
});
describe('active day and intensity', () => {
  it('under 5 minutes of study is not an active day; exactly 5 is', () => {
    expect(buildDaily(study(emptyAppData(), 2026, 3, 9, 9, 0, 4), NOW)['2026-03-09'].active).toBe(false);
    expect(buildDaily(study(emptyAppData(), 2026, 3, 9, 9, 0, 5), NOW)['2026-03-09'].active).toBe(true); expect(ACTIVE_MIN_STUDY_MS).toBe(5 * MIN);
  });
  it('level thresholds', () => { expect([0, 1.9, 2, 3.9, 4, 7.9, 8, 20].map(s => levelForScore(s, true))).toEqual([1, 1, 2, 2, 3, 3, 4, 4]); expect(levelForScore(50, false)).toBe(0); });
  it('study time maps to levels: 20 min=1, 45 min=2, 90 min=3, 150 min=4', () => {
    const lv = (m: number) => buildDaily(study(emptyAppData(), 2026, 3, 9, 8, 0, m), NOW)['2026-03-09'].level; expect([20, 45, 90, 150].map(lv)).toEqual([1, 2, 3, 4]);
  });
});
describe('streaks', () => {
  const daysData = (list: number[]) => list.reduce((d, day) => logActivity(d, { kind: 'problems', value: 1, date: `2026-03-${String(day).padStart(2, '0')}` }, L(2026, 3, day, 12)), emptyAppData());
  it('current streak counting today; longest tracked separately', () => {
    const s = computeStreaks(buildDaily(daysData([1, 2, 3, 4, 5, 7, 8, 9, 10]), NOW), TODAY);
    expect(s).toMatchObject({ current: 4, longest: 5, currentStart: '2026-03-07', longestStart: '2026-03-01', longestEnd: '2026-03-05', activeDays: 9, atRisk: false });
  });
  it('grace: not yet active today keeps the streak (at risk) through yesterday', () => {
    const s = computeStreaks(buildDaily(daysData([7, 8, 9]), NOW), TODAY); expect(s).toMatchObject({ current: 3, atRisk: true, lastActive: '2026-03-09' });
  });
  it('broken after a missed day', () => { expect(computeStreaks(buildDaily(daysData([5, 6, 7]), NOW), TODAY)).toMatchObject({ current: 0, longest: 3, atRisk: false }); });
  it('no data', () => { expect(computeStreaks({}, TODAY)).toMatchObject({ current: 0, longest: 0, activeDays: 0, lastActive: null }); });
  it('spans month/year boundaries and DST', () => {
    const d = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].reduce((x, k) => logActivity(x, { kind: 'problems', value: 1, date: k }, L(2027, 1, 2, 12)), emptyAppData());
    expect(computeStreaks(buildDaily(d, new Date(2027, 0, 2, 13).getTime()), '2027-01-02').current).toBe(4);
    const dst = ['2026-03-07', '2026-03-08', '2026-03-09'].reduce((x, k) => logActivity(x, { kind: 'problems', value: 1, date: k }, L(2026, 3, 9, 12)), emptyAppData());
    expect(computeStreaks(buildDaily(dst, NOW), '2026-03-09').current).toBe(3);
  });
});
describe('365-day heatmap', () => {
  const hm = () => { let d = emptyAppData(); d = study(d, 2026, 3, 9, 9, 0, 150); d = logActivity(d, { kind: 'problems', value: 2, date: '2026-01-15' }, L(2026, 3, 9, 12)); d = { ...d, activities: [...d.activities, { id: 'old', kind: 'problems', title: 'old', value: 2, date: '2025-03-09', createdAt: L(2025, 3, 9, 12), xp: 8, notes: '' }] }; return { d, h: buildHeatmap(buildDaily(d, NOW), TODAY) }; };
  it('has exactly 365 in-range days ending today, Monday-first columns of 7', () => {
    const { h } = hm(); const cells = h.weeks.flat(); expect(cells.filter(c => c.inRange)).toHaveLength(365); expect(h.weeks.every(w => w.length === 7)).toBe(true);
    expect(weekdayOf(h.weeks[0][0].date)).toBe(1); expect(h.from).toBe(addDays(TODAY, -364)); expect(h.weeks.length).toBe(53);
    const last = cells.filter(c => c.inRange).pop()!; expect(last.date).toBe(TODAY); expect(cells.filter(c => c.future).every(c => c.date > TODAY)).toBe(true);
  });
  it('cell levels and totals come from records; days outside the window are excluded', () => {
    const { h } = hm(); const by = Object.fromEntries(h.weeks.flat().map(c => [c.date, c]));
    expect(by['2026-03-09']).toMatchObject({ level: 4, studyMs: 150 * MIN }); expect(by['2026-01-15'].level).toBe(1); expect(by['2026-02-01'].level).toBe(0);
    expect(by['2025-03-09']?.inRange ?? false).toBe(false);   // 366 days ago is outside
    expect(h.activeDays).toBe(2); expect(h.studyMs).toBe(150 * MIN);
  });
  it('month labels are increasing columns', () => { const { h } = hm(); expect(h.months.length).toBeGreaterThanOrEqual(12); expect(h.months.every((m, i) => i === 0 || m.col > h.months[i - 1].col)).toBe(true); });
  it('supports other window sizes', () => { expect(buildHeatmap({}, TODAY, 30).weeks.flat().filter(c => c.inRange)).toHaveLength(30); });
  it('colors days against the goal saved for that date and leaves unknown history neutral', () => {
    let d = emptyAppData(); d = study(d, 2026, 3, 6, 9, 0, 90, 'green'); d = study(d, 2026, 3, 7, 9, 0, 45, 'yellow'); d = study(d, 2026, 3, 5, 9, 0, 30, 'grey'); d = study(d, 2026, 3, 4, 9, 0, 15, 'unknown');
    const heat = buildHeatmap(buildDaily(d, NOW), TODAY, 365, date => date < '2026-03-05' ? null : date === '2026-03-06' ? 60 : date === '2026-03-09' ? 90 : 60);
    const by = Object.fromEntries(heat.weeks.flat().map(c => [c.date, c]));
    expect(by['2026-03-06']).toMatchObject({ goalMinutes: 60, goalPercent: 150, goalBand: 'green' });
    expect(by['2026-03-07'].goalBand).toBe('yellow'); expect(by['2026-03-05'].goalBand).toBe('grey');
    expect(by['2026-03-08'].goalBand).toBe('red'); expect(by[TODAY].goalBand).toBe('neutral');
    expect(by['2026-03-04']).toMatchObject({ goalMinutes: null, goalBand: 'neutral' });
  });
});
describe('day details', () => {
  it('lists the real records behind a cell', () => {
    let d = emptyAppData(); d = study(d, 2026, 3, 9, 9, 0, 60, 'S1'); d = logActivity(d, { kind: 'problems', value: 5, title: 'Trees', date: '2026-03-09' }, L(2026, 3, 9, 20));
    d = addQuest(d, 'Ship it', 'NORMAL', {}, L(2026, 3, 9, 8)); d = finishQuest(d, d.state.quests[0].id, L(2026, 3, 9, 22));
    const x = dayDetails(d, '2026-03-09', NOW);
    expect(x.sessions).toHaveLength(1); expect(x.sessions[0]).toMatchObject({ id: 'S1', ms: 60 * MIN }); expect(x.activities[0].title).toBe('Trees'); expect(x.quests[0].title).toBe('Ship it');
    expect(x.xp.reduce((s, t) => s + t.amount, 0)).toBe(x.summary.xp); expect(dayDetails(d, '2026-03-01', NOW).summary.active).toBe(false);
  });
});

describe('day details: a session that switched quest is attributed per quest', () => {
  const game = () => emptyAppData().state;
  const base = () => { let t = startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'SW' }, L(2026, 3, 2, 23, 30)); t = switchQuest(t, 'ai', L(2026, 3, 3, 0, 15)); return { ...emptyAppData(), timer: endSession({ timer: t, game: game() }, L(2026, 3, 3, 0, 45)).timer }; };
  it('splits one session into one row per quest, each with only that quest\'s time on that day', () => {
    const d = base(); const a = dayDetails(d, '2026-03-02', NOW).sessions, b = dayDetails(d, '2026-03-03', NOW).sessions;
    expect(a).toHaveLength(1); expect(a[0]).toMatchObject({ categoryId: 'math', ms: 30 * MIN, id: 'SW' });
    expect(b.map(x => [x.categoryId, x.ms])).toEqual([['math', 15 * MIN], ['ai', 30 * MIN]]);
    expect(new Set(b.map(x => x.key)).size).toBe(2); expect(b.every(x => x.id === 'SW' && x.switched)).toBe(true);
    expect(b.reduce((n, x) => n + x.ms, 0)).toBe(dayDetails(d, '2026-03-03', NOW).summary.studyMs);   // rows add up to the day total
  });
  it('an unswitched session still yields exactly one row keyed by the plain session id', () => {
    const d = study(emptyAppData(), 2026, 3, 9, 9, 0, 60, 'S1'); const r = dayDetails(d, '2026-03-09', NOW).sessions;
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ id: 'S1', key: 'S1', switched: false });
  });
  it('a running switched session is split too and stays live', () => {
    let t = startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'LV' }, L(2026, 3, 10, 14, 0)); t = switchQuest(t, 'ai', L(2026, 3, 10, 14, 20));
    const r = dayDetails({ ...emptyAppData(), timer: t }, '2026-03-10', NOW).sessions;
    expect(r.map(x => [x.categoryId, x.ms, x.live])).toEqual([['math', 20 * MIN, true], ['ai', 40 * MIN, true]]);
  });
});
