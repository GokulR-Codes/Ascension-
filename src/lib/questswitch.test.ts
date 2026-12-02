import { describe, it, expect } from 'vitest';
import {
  startSession, pauseSession, resumeSession, endSession, switchQuest, questSpans, allQuestSpans, questStats, currentQuestId,
  addCategory, updateQuest, questSessions, setQuestArchived, deleteCategory, parseTimerState, questName, computeStudyXp, splitByLocalDay,
  defaultTimerState, OTHER_CATEGORY_ID, TimerState, Span,
} from './timer';
import { categoryBreakdown } from './analytics';
import { testTimer, L } from './testkit';
import { GameState } from './engine';
import type { AppData } from './schema';

const MIN = 60_000;
const ms = (iso: string) => Date.parse(iso);
const game = (): GameState => ({ quests: [], xpLog: [] });
const run = (s: TimerState, cat = 'math') => startSession(s, { categoryId: cat, mode: 'stopwatch', id: 'S1' }, L(2026, 3, 2, 9, 0));
const sum = (spans: Span[]) => spans.reduce((a, [x, y]) => a + (y - x), 0);
const byQuest = (s: TimerState, now: number) => { const m: Record<string, number> = {}; for (const q of allQuestSpans(s, now)) m[q.categoryId] = (m[q.categoryId] ?? 0) + sum([q.span]); return m; };

describe('switchQuest (Phase 3)', () => {
  it('records the switch on the SAME session: no second session, no change to the start quest', () => {
    let s = run(testTimer()); s = switchQuest(s, 'programming', L(2026, 3, 2, 9, 30));
    expect(s.active!.categoryId).toBe('math'); expect(s.active!.switches).toEqual([{ at: L(2026, 3, 2, 9, 30), categoryId: 'programming' }]);
    expect(currentQuestId(s.active!)).toBe('programming'); expect(s.sessions).toHaveLength(0);
  });
  it('switching to the quest already running is a no-op (same object)', () => {
    const s = run(testTimer()); expect(switchQuest(s, 'math', L(2026, 3, 2, 9, 5))).toBe(s);
    const t = switchQuest(s, 'ai', L(2026, 3, 2, 9, 5)); expect(switchQuest(t, 'ai', L(2026, 3, 2, 9, 6))).toBe(t);
  });
  it('rejects: no session, unknown quest, archived quest, invalid time', () => {
    expect(() => switchQuest(testTimer(), 'math')).toThrow('No study session');
    const s = run(testTimer()); expect(() => switchQuest(s, 'nope')).toThrow('Unknown');
    expect(() => switchQuest(setQuestArchived(s, 'ai', true), 'ai')).toThrow('archived');
    expect(() => switchQuest(s, 'ai', 'not-a-date')).toThrow('Invalid');
  });
  it('a switch can never be earlier than the start, a pause/resume, or the previous switch (clock skew clamps forward)', () => {
    let s = run(testTimer()); s = switchQuest(s, 'ai', L(2026, 3, 2, 8, 0));           // before start
    expect(s.active!.switches![0].at).toBe(L(2026, 3, 2, 9, 0));
    s = pauseSession(s, L(2026, 3, 2, 9, 20)); s = switchQuest(s, 'ml', L(2026, 3, 2, 9, 10)); // before the pause
    expect(ms(s.active!.switches![1].at)).toBe(ms(L(2026, 3, 2, 9, 20)));
  });
  it('is allowed while paused and the paused gap is not counted for either quest', () => {
    let s = run(testTimer()); s = pauseSession(s, L(2026, 3, 2, 9, 20)); s = switchQuest(s, 'ai', L(2026, 3, 2, 9, 40));
    s = resumeSession(s, L(2026, 3, 2, 10, 0));
    const q = byQuest(s, ms(L(2026, 3, 2, 10, 30)));
    expect(q.math).toBe(20 * MIN); expect(q.ai).toBe(30 * MIN);
  });
});

describe('questSpans: no lost or double-counted seconds', () => {
  const T = (m: number) => ms(L(2026, 3, 2, 9, 0)) + m * MIN;
  it('splits one segment at each switch and always sums back to the input', () => {
    const sw = [{ at: new Date(T(10)).toISOString(), categoryId: 'b' }, { at: new Date(T(25)).toISOString(), categoryId: 'c' }];
    const out = questSpans('a', sw, [[T(0), T(40)]]);
    expect(out.map(o => [o.categoryId, (o.span[1] - o.span[0]) / MIN])).toEqual([['a', 10], ['b', 15], ['c', 15]]);
    expect(sum(out.map(o => o.span))).toBe(40 * MIN);
  });
  it('handles a switch inside a pause gap, before the first segment, after the last, and duplicates', () => {
    const segs: Span[] = [[T(0), T(10)], [T(20), T(30)]];
    const sw = [{ at: new Date(T(15)).toISOString(), categoryId: 'b' }, { at: new Date(T(15)).toISOString(), categoryId: 'b' }, { at: new Date(T(99)).toISOString(), categoryId: 'z' }];
    const out = questSpans('a', sw, segs);
    expect(out.map(o => [o.categoryId, (o.span[1] - o.span[0]) / MIN])).toEqual([['a', 10], ['b', 10]]);
    expect(sum(out.map(o => o.span))).toBe(sum(segs));
    expect(questSpans('a', [{ at: new Date(T(-5)).toISOString(), categoryId: 'b' }], [[T(0), T(10)]]).map(o => o.categoryId)).toEqual(['b']);
  });
  it('without switches it is the identity (old sessions behave exactly as before)', () => {
    const segs: Span[] = [[T(0), T(10)], [T(20), T(30)]];
    expect(questSpans('a', undefined, segs).map(o => o.span)).toEqual(segs);
    expect(questSpans('a', [], [[T(5), T(5)]])).toEqual([]);
  });
  it('is safe on garbage switch times and unsorted input', () => {
    const out = questSpans('a', [{ at: 'x', categoryId: 'q' }, { at: new Date(T(20)).toISOString(), categoryId: 'c' }, { at: new Date(T(10)).toISOString(), categoryId: 'b' }], [[T(0), T(30)]]);
    expect(out.map(o => o.categoryId)).toEqual(['a', 'b', 'c']); expect(sum(out.map(o => o.span))).toBe(30 * MIN);
  });
});

describe('ending a session that switched quests', () => {
  const make = () => { let s = run(testTimer()); s = switchQuest(s, 'programming', L(2026, 3, 2, 9, 30)); return s; };
  it('writes ONE session (start quest kept), keeps the switches, and per-quest time is exact', () => {
    const r = endSession({ timer: make(), game: game() }, L(2026, 3, 2, 10, 0));
    expect(r.timer.sessions).toHaveLength(1); const x = r.timer.sessions[0];
    expect(x.categoryId).toBe('math'); expect(x.activeDuration).toBe(3600); expect(x.switches).toHaveLength(1);
    const q = byQuest(r.timer, ms(L(2026, 3, 2, 12)));
    expect(q.math).toBe(30 * MIN); expect(q.programming).toBe(30 * MIN); expect(q.math + q.programming).toBe(x.activeDuration * 1000);
  });
  it('XP is paid once from the whole session, identical to a session with no switch (no farming by switching)', () => {
    const withSwitch = endSession({ timer: make(), game: game() }, L(2026, 3, 2, 10, 0));
    const plain = endSession({ timer: run(testTimer()), game: game() }, L(2026, 3, 2, 10, 0));
    expect(withSwitch.session!.xpAwarded).toBe(computeStudyXp(3600)); expect(withSwitch.session!.xpAwarded).toBe(plain.session!.xpAwarded);
    expect(withSwitch.game.xpLog).toHaveLength(1);
  });
  it('ending twice stays idempotent (no second record or payout)', () => {
    const a = endSession({ timer: make(), game: game() }, L(2026, 3, 2, 10, 0));
    const b = endSession(a, L(2026, 3, 2, 10, 5)); expect(b.timer.sessions).toHaveLength(1); expect(b.game.xpLog).toHaveLength(1);
  });
  it('a session with no switch has no `switches` key at all (stored shape unchanged)', () => {
    const r = endSession({ timer: run(testTimer()), game: game() }, L(2026, 3, 2, 10, 0)); expect('switches' in r.timer.sessions[0]).toBe(false);
  });
  it('splits correctly across midnight: day totals per quest are right', () => {
    let s = startSession(testTimer(), { categoryId: 'math', mode: 'stopwatch', id: 'N' }, L(2026, 3, 2, 23, 30));
    s = switchQuest(s, 'ai', L(2026, 3, 3, 0, 15)); const r = endSession({ timer: s, game: game() }, L(2026, 3, 3, 0, 45));
    const q = allQuestSpans(r.timer, ms(L(2026, 3, 4)));
    const mathDays = splitByLocalDay(q.filter(x => x.categoryId === 'math').map(x => x.span)); const aiDays = splitByLocalDay(q.filter(x => x.categoryId === 'ai').map(x => x.span));
    expect(mathDays['2026-03-02']).toBe(30 * MIN); expect(mathDays['2026-03-03']).toBe(15 * MIN); expect(aiDays['2026-03-03']).toBe(30 * MIN);
  });
  it('a live (running) session is included in per-quest time, and ticks forward', () => {
    const s = make(); expect(byQuest(s, ms(L(2026, 3, 2, 9, 45)))).toEqual({ math: 30 * MIN, programming: 15 * MIN });
  });
});

describe('questStats', () => {
  it('reports today / week / all-time, finished-session count and the day streak per quest', () => {
    let s = testTimer(); let g = game();
    for (const [d, cat] of [[2, 'math'], [3, 'math'], [4, 'ai'], [5, 'math']] as const) {
      s = startSession(s, { categoryId: cat, mode: 'stopwatch', id: `D${d}` }, L(2026, 3, d, 9)); ({ timer: s, game: g } = endSession({ timer: s, game: g }, L(2026, 3, d, 10)));
    }
    const st = Object.fromEntries(questStats(s, ms(L(2026, 3, 5, 12))).map(x => [x.id, x]));
    expect(st.math.todayMs).toBe(60 * MIN); expect(st.math.allMs).toBe(180 * MIN); expect(st.math.sessions).toBe(3);
    expect(st.math.streakDays).toBe(1);   // 5th yes, 4th no (ai only) -> breaks
    expect(st.ai.streakDays).toBe(1);      // ai: nothing yet today, but yesterday (the 4th) counts, so the streak is still alive at 1
  });
  it('streak counts consecutive days, and is still alive if today has no time yet but yesterday does', () => {
    let s = testTimer(); let g = game();
    for (const d of [2, 3, 4]) { s = startSession(s, { categoryId: 'math', mode: 'stopwatch', id: `K${d}` }, L(2026, 3, d, 9)); ({ timer: s, game: g } = endSession({ timer: s, game: g }, L(2026, 3, d, 9, 30))); }
    const m = (now: number) => questStats(s, now).find(x => x.id === 'math')!;
    expect(m(ms(L(2026, 3, 4, 12))).streakDays).toBe(3); expect(m(ms(L(2026, 3, 5, 8))).streakDays).toBe(3); expect(m(ms(L(2026, 3, 6, 8))).streakDays).toBe(0);
  });
  it('is quest-aware for a switched session and lists every quest (archived too) with zeros when unused', () => {
    let s = run(testTimer()); s = switchQuest(s, 'ai', L(2026, 3, 2, 9, 20)); const r = endSession({ timer: setQuestArchived(s, 'ml', true), game: game() }, L(2026, 3, 2, 10));
    const st = Object.fromEntries(questStats(r.timer, ms(L(2026, 3, 2, 12))).map(x => [x.id, x]));
    expect(st.math.allMs).toBe(20 * MIN); expect(st.ai.allMs).toBe(40 * MIN); expect(st.ml.allMs).toBe(0); expect(st.ml.sessions).toBe(0);
    expect(st.math.sessions).toBe(1); expect(st.ai.sessions).toBe(1);
  });
});

describe('analytics categoryBreakdown is quest-aware', () => {
  it('gives each quest only its own minutes and names the fallback General', () => {
    let s = run(testTimer(), OTHER_CATEGORY_ID); s = switchQuest(s, 'math', L(2026, 3, 2, 9, 15)); const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 45));
    const out = categoryBreakdown({ timer: r.timer } as unknown as AppData, ms(L(2026, 3, 3)), '2026-03-02', '2026-03-02');
    expect(Object.fromEntries(out.map(o => [o.name, o.value]))).toEqual({ Mathematics: 30, General: 15 });
  });
});

describe('quest management', () => {
  it('addCategory with colour + icon; without style adds no extra keys (shape unchanged)', () => {
    let s = addCategory(defaultTimerState(), 'Guitar', { color: '#FF8800', icon: '🎸' }); expect(s.categories.at(-1)).toMatchObject({ name: 'Guitar', color: '#ff8800', icon: '🎸' });
    s = addCategory(s, 'Plain'); expect(Object.keys(s.categories.at(-1)!).sort()).toEqual(['id', 'name']);
    s = addCategory(s, 'Bad', { color: 'red', icon: '   ' }); expect(Object.keys(s.categories.at(-1)!).sort()).toEqual(['id', 'name']);
  });
  it('updateQuest renames / recolours / clears; keeps names unique; General can be restyled', () => {
    let s = addCategory(defaultTimerState(), 'Guitar', { color: '#112233' }); const id = s.categories.at(-1)!.id;
    s = updateQuest(s, id, { name: 'Bass', icon: '🎵' }); expect(s.categories.at(-1)).toMatchObject({ name: 'Bass', icon: '🎵', color: '#112233' });
    s = updateQuest(s, id, { color: null, icon: null }); expect(s.categories.at(-1)).toEqual({ id, name: 'Bass' });
    expect(() => updateQuest(s, id, { name: 'other' })).toThrow(); expect(() => updateQuest(s, 'zzz', { name: 'x' })).toThrow('Unknown');
    expect(updateQuest(s, OTHER_CATEGORY_ID, { color: '#abcdef' }).categories[0].color).toBe('#abcdef');
  });
  it('archive hides but keeps history; General and a running quest cannot be archived; archived quests cannot be started; unarchive works', () => {
    let s = testTimer(); expect(() => setQuestArchived(s, OTHER_CATEGORY_ID, true)).toThrow('General');
    s = setQuestArchived(s, 'ai', true); expect(s.categories.find(c => c.id === 'ai')!.archived).toBe(true);
    expect(() => startSession(s, { categoryId: 'ai', mode: 'stopwatch' })).toThrow('archived');
    s = setQuestArchived(s, 'ai', false); expect('archived' in s.categories.find(c => c.id === 'ai')!).toBe(false);
    let live = run(testTimer()); expect(() => setQuestArchived(live, 'math', true)).toThrow('active session');
    live = switchQuest(live, 'ai', L(2026, 3, 2, 9, 5)); expect(() => setQuestArchived(live, 'ai', true)).toThrow('active session');
  });
  it('delete moves history (including switch references) to General and is blocked while a switch points at the quest', () => {
    let s = run(testTimer()); s = switchQuest(s, 'ai', L(2026, 3, 2, 9, 20));
    expect(() => deleteCategory(s, 'ai')).toThrow('End the active session'); expect(() => deleteCategory(s, 'math')).toThrow('End the active session');
    const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 10)); const d = deleteCategory(r.timer, 'ai');
    expect(d.sessions[0].switches![0].categoryId).toBe(OTHER_CATEGORY_ID);
    const q = Object.fromEntries(questStats(d, ms(L(2026, 3, 3))).map(x => [x.id, x.allMs])); expect(q.other).toBe(40 * MIN); expect(q.math).toBe(20 * MIN);
  });
  it('questName shows the protected fallback as General and everything else as stored', () => {
    expect(questName({ id: 'other', name: 'Other' })).toBe('General'); expect(questName(undefined)).toBe('General'); expect(questName({ id: 'x', name: 'Piano' })).toBe('Piano');
  });
});

describe('persistence / migration of the new optional fields', () => {
  it('a save made before Phase 3 loads byte-for-byte the same (no new keys appear)', () => {
    let s = run(testTimer()); const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 10)); const json = JSON.parse(JSON.stringify(r.timer));
    expect(parseTimerState(json)).toEqual(r.timer);
  });
  it('round-trips colour, icon, archived and switches (also on the running session)', () => {
    let s = updateQuest(testTimer(), 'math', { color: '#00ff00', icon: '📐' }); s = setQuestArchived(s, 'ml', true);
    s = run(s); s = switchQuest(s, 'ai', L(2026, 3, 2, 9, 30));
    expect(parseTimerState(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const done = endSession({ timer: s, game: game() }, L(2026, 3, 2, 10)).timer; expect(parseTimerState(JSON.parse(JSON.stringify(done)))).toEqual(done);
  });
  it('discards corrupt style/switch data instead of crashing: bad colour, bad icon, junk switches, unknown quests -> General, archived General ignored', () => {
    const p = parseTimerState({
      categories: [{ id: 'other', name: 'Other', archived: true }, { id: 'a', name: 'A', color: 'blue', icon: 5, archived: 'yes' }, { id: 'b', name: 'B', color: '#ABCDEF', icon: '🎯' }],
      sessions: [{ id: 's', categoryId: 'a', startTime: L(2026, 3, 2, 9), endTime: L(2026, 3, 2, 10), segments: [[L(2026, 3, 2, 9), L(2026, 3, 2, 10)]], switches: [null, { at: 'x', categoryId: 'b' }, { at: L(2026, 3, 2, 9, 30), categoryId: 'gone' }, { at: L(2026, 3, 2, 9, 40) }] }],
      active: null,
    });
    expect(p.categories.find(c => c.id === 'other')!.archived).toBeUndefined();
    expect(p.categories.find(c => c.id === 'a')).toEqual({ id: 'a', name: 'A' });
    expect(p.categories.find(c => c.id === 'b')).toEqual({ id: 'b', name: 'B', color: '#abcdef', icon: '🎯' });
    expect(p.sessions[0].switches).toEqual([{ at: L(2026, 3, 2, 9, 30), categoryId: OTHER_CATEGORY_ID }]);
  });
  it('`switches: "garbage"` on a running session is dropped', () => {
    const p = parseTimerState({ categories: [], sessions: [], active: { id: 'x', categoryId: 'other', mode: 'stopwatch', startedAt: L(2026, 3, 2, 9), events: [], notes: '', switches: 'garbage' } });
    expect(p.active && 'switches' in p.active).toBe(false);
  });
});

describe('questSessions', () => {
  it('lists finished sessions per quest (newest first) with only that quest\'s milliseconds, and flags switched sessions', () => {
    let s = testTimer(); let g = game();
    s = startSession(s, { categoryId: 'math', mode: 'stopwatch', id: 'A' }, L(2026, 3, 2, 9)); ({ timer: s, game: g } = endSession({ timer: s, game: g }, L(2026, 3, 2, 10)));
    s = startSession(s, { categoryId: 'math', mode: 'stopwatch', id: 'B' }, L(2026, 3, 3, 9)); s = switchQuest(s, 'ai', L(2026, 3, 3, 9, 15)); ({ timer: s, game: g } = endSession({ timer: s, game: g }, L(2026, 3, 3, 10)));
    expect(questSessions(s, 'math').map(x => [x.id, x.ms / MIN, x.switched])).toEqual([['B', 15, true], ['A', 60, false]]);
    expect(questSessions(s, 'ai').map(x => [x.id, x.ms / MIN])).toEqual([['B', 45]]);
    expect(questSessions(s, 'ml')).toEqual([]);
  });
});
