import { describe, it, expect } from 'vitest';
import {
  defaultTimerState, startSession, pauseSession, resumeSession, endSession, discardSession, setActiveNotes,
  activeMs, studySegments, timerView, pomodoroPhase, computeStudyXp, studySummary, splitByLocalDay, allSegments,
  addCategory, renameCategory, deleteCategory, parseTimerState, formatClock, formatDuration,
  startOfDay, startOfWeek, startOfMonth, TimerState, DEFAULT_CATEGORIES, POMODORO_DEFAULT, OTHER_CATEGORY_ID,
} from './timer';
import { testTimer } from './testkit';
import { GameState, awardXP, totalXP } from './engine';

const MIN = 60_000;
/** Local-time helper so the tests are timezone independent. Returns an ISO string. */
const L = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).toISOString();
const ms = (iso: string) => Date.parse(iso);
const game = (): GameState => ({ quests: [], xpLog: [] });
const fresh = () => testTimer();
const start = (s: TimerState, now: string, extra: Partial<Parameters<typeof startSession>[1]> = {}) =>
  startSession(s, { categoryId: 'math', mode: 'stopwatch', id: 'S1', ...extra }, now);

describe('elapsed-time calculation', () => {
  it('is derived from timestamps, not counted', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 9, 0)))).toBe(0);
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 9, 42, 30)))).toBe(42.5 * MIN);
    // a background tab that was throttled for 3 hours still reads correctly the moment it wakes
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 12, 0)))).toBe(180 * MIN);
  });
  it('never goes negative if the clock moves backwards', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 8, 0)))).toBe(0);
  });
  it('rejects bad input', () => {
    expect(() => start(fresh(), L(2026, 3, 2), { categoryId: 'nope' })).toThrow(/category/);
    expect(() => start(fresh(), L(2026, 3, 2), { mode: 'custom' })).toThrow(/duration/);
    expect(() => start(fresh(), L(2026, 3, 2), { mode: 'custom', targetMinutes: 0 })).toThrow();
    expect(() => start(fresh(), 'garbage')).toThrow();
  });
});

describe('pause / resume and paused time excluded', () => {
  it('excludes every paused stretch', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0));
    s = pauseSession(s, L(2026, 3, 2, 9, 30));    // 30 min studied
    s = resumeSession(s, L(2026, 3, 2, 10, 30));  // 60 min paused (must not count)
    s = pauseSession(s, L(2026, 3, 2, 10, 40));   // +10 min studied
    s = resumeSession(s, L(2026, 3, 2, 11, 0));   // 20 min paused
    const now = ms(L(2026, 3, 2, 11, 15));        // +15 min studied
    expect(activeMs(s.active!, now)).toBe(55 * MIN);
    expect(timerView(s.active!, now).status).toBe('active');
  });
  it('time stops while paused, however long you wait', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0));
    s = pauseSession(s, L(2026, 3, 2, 9, 10));
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 9, 11)))).toBe(10 * MIN);
    expect(activeMs(s.active!, ms(L(2026, 3, 9, 9, 11)))).toBe(10 * MIN);
    expect(timerView(s.active!, ms(L(2026, 3, 9, 9, 11))).status).toBe('paused');
  });
  it('pause and resume are idempotent (double clicks, stale tabs)', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0));
    expect(resumeSession(s, L(2026, 3, 2, 9, 5))).toBe(s);
    s = pauseSession(s, L(2026, 3, 2, 9, 10));
    expect(pauseSession(s, L(2026, 3, 2, 9, 20))).toBe(s);
    expect(s.active!.events).toHaveLength(1);
  });
  it('ending while paused records only the active time', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0));
    s = pauseSession(s, L(2026, 3, 2, 9, 20));
    const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 18, 0));
    expect(r.session!.activeDuration).toBe(20 * 60);
  });
});

describe('refresh during an active session', () => {
  it('survives a JSON round trip (localStorage) and keeps counting from timestamps', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0), { notes: 'graph theory' });
    s = pauseSession(s, L(2026, 3, 2, 9, 30));
    s = resumeSession(s, L(2026, 3, 2, 9, 40));
    const reloaded = parseTimerState(JSON.parse(JSON.stringify(s)));   // "refresh" / browser restart
    expect(reloaded.active).toEqual(s.active);
    const later = ms(L(2026, 3, 2, 10, 10));   // 70 min after the start, 10 min of it paused; the tab was closed in between
    expect(activeMs(reloaded.active!, later)).toBe(60 * MIN);
    expect(activeMs(reloaded.active!, later)).toBe(activeMs(s.active!, later));
    expect(reloaded.active!.notes).toBe('graph theory');
  });
  it('a reloaded session can be ended normally and still pays once', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    const reloaded = parseTimerState(JSON.parse(JSON.stringify(s)));
    const r = endSession({ timer: reloaded, game: game() }, L(2026, 3, 2, 9, 30));
    expect(r.session!.activeDuration).toBe(30 * 60);
    expect(r.timer.active).toBeNull();
    expect(totalXP(r.game.xpLog)).toBe(30 + 10);
  });
  it('repairs corrupted persisted data instead of crashing', () => {
    expect(parseTimerState(null)).toEqual(defaultTimerState());
    expect(parseTimerState('junk')).toEqual(defaultTimerState());
    expect(parseTimerState({ categories: 'x', sessions: 7, active: 3 })).toEqual(defaultTimerState());
    const p = parseTimerState({
      categories: [{ id: 'a', name: 'A' }, { id: 'a', name: 'dup' }, { id: 5 }],
      active: { id: 'x', categoryId: 'ghost', mode: 'custom', startedAt: L(2026, 3, 2), events: [{ type: 'pause', at: 'bad' }, { type: 'pause', at: L(2026, 3, 2, 1) }], targetMinutes: -4 },
      sessions: [{ id: 's', startTime: 'bad' }, { id: 's2', startTime: L(2026, 3, 1), endTime: L(2026, 3, 1, 1), segments: [[L(2026, 3, 1), L(2026, 3, 1, 1)]], categoryId: 'zzz' }],
    });
    expect(p.categories.map(c => c.id)).toEqual(['a', 'other']);
    expect(p.active!.categoryId).toBe('other');
    expect(p.active!.events).toHaveLength(1);
    expect(p.active!.targetMinutes).toBe(25);
    expect(p.sessions).toHaveLength(1);
    expect(p.sessions[0].activeDuration).toBe(3600);
    expect(p.sessions[0].categoryId).toBe('other');
  });
});

describe('overlap prevention (one active session, no duplicate records)', () => {
  it('cannot start a second session while one is active', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    expect(() => startSession(s, { categoryId: 'ai', mode: 'stopwatch', id: 'S2' }, L(2026, 3, 2, 9, 5))).toThrow(/already in progress/);
    expect(s.active!.id).toBe('S1');
  });
  it('cannot start while paused either', () => {
    const s = pauseSession(start(fresh(), L(2026, 3, 2, 9, 0)), L(2026, 3, 2, 9, 5));
    expect(() => startSession(s, { categoryId: 'ai', mode: 'stopwatch' }, L(2026, 3, 2, 9, 6))).toThrow();
  });
  it('ending twice creates exactly one record', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    const one = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 30));
    const two = endSession({ timer: one.timer, game: one.game }, L(2026, 3, 2, 9, 31));
    expect(two.session).toBeNull();
    expect(two.timer.sessions).toHaveLength(1);
  });
  it('a stale copy of the same session id cannot duplicate the record', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    const one = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 30));
    const stale: TimerState = { ...one.timer, active: s.active };   // e.g. an old tab saved the active session back
    const two = endSession({ timer: stale, game: one.game }, L(2026, 3, 2, 9, 45));
    expect(two.timer.sessions).toHaveLength(1);
    expect(two.timer.sessions[0].activeDuration).toBe(30 * 60);
    expect(totalXP(two.game.xpLog)).toBe(40);
  });
  it('a new session can start after the previous one ends; discard leaves no record', () => {
    const a = endSession({ timer: start(fresh(), L(2026, 3, 2, 9, 0)), game: game() }, L(2026, 3, 2, 9, 10));
    const b = startSession(a.timer, { categoryId: 'ml', mode: 'stopwatch', id: 'S2' }, L(2026, 3, 2, 9, 20));
    expect(b.active!.id).toBe('S2');
    const d = discardSession(b);
    expect(d.active).toBeNull();
    expect(d.sessions).toHaveLength(1);
  });
});

describe('midnight boundary', () => {
  const s0 = start(fresh(), L(2026, 3, 2, 23, 50));
  const ended = endSession({ timer: s0, game: game() }, L(2026, 3, 3, 0, 20));
  it('one session across midnight is recorded once with full duration', () => {
    expect(ended.timer.sessions).toHaveLength(1);
    expect(ended.session!.activeDuration).toBe(30 * 60);
  });
  it('splits study time between the two local days', () => {
    const split = splitByLocalDay(allSegments(ended.timer, ms(L(2026, 3, 3, 0, 20))));
    expect(split['2026-03-02']).toBe(10 * MIN);
    expect(split['2026-03-03']).toBe(20 * MIN);
  });
  it('"today" only counts the part after midnight, lifetime counts all', () => {
    const sum = studySummary(ended.timer, ms(L(2026, 3, 3, 0, 20)));
    expect(sum.today).toBe(20 * MIN);
    expect(sum.lifetime).toBe(30 * MIN);
    // the day before still shows its 10 minutes
    expect(studySummary(ended.timer, ms(L(2026, 3, 2, 23, 59))).today).toBe(9 * MIN);
  });
  it('a live (still running) session is split at midnight too', () => {
    const live = start(fresh(), L(2026, 3, 2, 23, 50));
    const sum = studySummary(live, ms(L(2026, 3, 3, 0, 5)));
    expect(sum.today).toBe(5 * MIN);
    expect(sum.lifetime).toBe(15 * MIN);
  });
  it('week boundary (Monday) and month boundary', () => {
    expect(new Date(startOfWeek(ms(L(2026, 11, 22, 12)))).getDate()).toBe(16);          // Sunday 22 Nov -> Monday 16 Nov
    expect(new Date(startOfWeek(ms(L(2026, 11, 23, 0, 1)))).getDate()).toBe(23);        // Monday starts a new week
    const sun = endSession({ timer: start(fresh(), L(2026, 11, 22, 23, 50)), game: game() }, L(2026, 11, 23, 0, 10));
    const now = ms(L(2026, 11, 23, 0, 10));
    expect(studySummary(sun.timer, now).week).toBe(10 * MIN);          // only the Monday part
    const jan = endSession({ timer: start(fresh(), L(2026, 1, 31, 23, 40)), game: game() }, L(2026, 2, 1, 0, 10));
    expect(studySummary(jan.timer, ms(L(2026, 2, 1, 0, 10))).month).toBe(10 * MIN);
    expect(startOfMonth(ms(L(2026, 2, 15)))).toBe(ms(L(2026, 2, 1)));
    expect(startOfDay(ms(L(2026, 2, 15, 13, 5)))).toBe(ms(L(2026, 2, 15)));
  });
});

describe('duplicate XP prevention', () => {
  it('XP is paid once per session id via the study source type', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0));
    const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 30));
    expect(r.game.xpLog).toHaveLength(1);
    expect(r.game.xpLog[0]).toMatchObject({ sourceType: 'study', sourceId: 'S1', amount: 40 });
    expect(r.session!.xpAwarded).toBe(40);
    // replaying the same ending against the already-paid ledger never pays again
    const replay = endSession({ timer: s, game: r.game }, L(2026, 3, 2, 9, 30));
    expect(totalXP(replay.game.xpLog)).toBe(40);
    expect(replay.game.xpLog).toHaveLength(1);
    expect(replay.session!.xpAwarded).toBe(40);   // reports what was really paid
    expect(replay.award).toBeNull();
  });
  it('awardXP itself blocks a direct duplicate for the same session id', () => {
    const r = endSession({ timer: start(fresh(), L(2026, 3, 2, 9, 0)), game: game() }, L(2026, 3, 2, 9, 30));
    const again = awardXP(r.game.xpLog, { amount: 40, reason: 'x', sourceType: 'study', sourceId: 'S1' });
    expect(again.tx).toBeNull();
    expect(totalXP(again.log)).toBe(40);
  });
  it('a session under one active minute is recorded but earns no XP (and does not throw)', () => {
    const r = endSession({ timer: start(fresh(), L(2026, 3, 2, 9, 0)), game: game() }, L(2026, 3, 2, 9, 0, 40));
    expect(r.session!.activeDuration).toBe(40);
    expect(r.session!.xpAwarded).toBe(0);
    expect(r.game.xpLog).toHaveLength(0);
  });
  it('level-up info comes back from awardXP', () => {
    const r = endSession({ timer: start(fresh(), L(2026, 3, 2, 9, 0)), game: game() }, L(2026, 3, 2, 11, 0));   // 120 min -> 130 XP
    expect(r.award!.from).toBe(1);
    expect(r.award!.to).toBe(2);
  });
});

describe('XP formula', () => {
  it('1 XP per full active minute, +10 focus bonus from 25 min, capped at 240 base', () => {
    expect(computeStudyXp(0)).toBe(0);
    expect(computeStudyXp(59)).toBe(0);
    expect(computeStudyXp(60)).toBe(1);
    expect(computeStudyXp(24 * 60 + 59)).toBe(24);
    expect(computeStudyXp(25 * 60)).toBe(35);
    expect(computeStudyXp(240 * 60)).toBe(250);
    expect(computeStudyXp(10 * 3600)).toBe(250);     // forgotten timer cannot farm
  });
});

describe('Pomodoro (breaks never count as study)', () => {
  const p = (s: TimerState) => s.active!;
  it('phase schedule: 25/5 x3, then 25 + 15 long break', () => {
    expect(pomodoroPhase(0).phase).toBe('study');
    expect(pomodoroPhase(25 * MIN).phase).toBe('break');
    expect(pomodoroPhase(30 * MIN).phase).toBe('study');
    expect(pomodoroPhase(30 * MIN).index).toBe(2);
    // 4th study ends at 3*30 + 25 = 115 -> long break 115..130
    expect(pomodoroPhase(115 * MIN).phase).toBe('long-break');
    expect(pomodoroPhase(129 * MIN).phase).toBe('long-break');
    expect(pomodoroPhase(130 * MIN).phase).toBe('study');
    expect(pomodoroPhase(130 * MIN).intervalInCycle).toBe(1);   // a new cycle starts
  });
  it('study time excludes breaks', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro' });
    expect(activeMs(p(s), ms(L(2026, 3, 2, 9, 25)))).toBe(25 * MIN);
    expect(activeMs(p(s), ms(L(2026, 3, 2, 9, 28)))).toBe(25 * MIN);   // in break
    expect(activeMs(p(s), ms(L(2026, 3, 2, 9, 30)))).toBe(25 * MIN);
    expect(activeMs(p(s), ms(L(2026, 3, 2, 9, 40)))).toBe(35 * MIN);   // 10 min into interval 2
    // 2 h 10 min of running = 4 study (100) + 3 short + 1 long break (30) + 0
    expect(activeMs(p(s), ms(L(2026, 3, 2, 11, 10)))).toBe(100 * MIN);
  });
  it('breaks end up as gaps in the recorded segments, and XP only counts study minutes', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro' });
    const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 55));   // 25 study, 5 break, 25 study
    expect(r.session!.activeDuration).toBe(50 * 60);
    expect(r.session!.segments).toHaveLength(2);
    expect(r.session!.xpAwarded).toBe(50 + 10);
  });
  it('pausing freezes the phase clock too', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro' });
    s = pauseSession(s, L(2026, 3, 2, 9, 20));
    s = resumeSession(s, L(2026, 3, 2, 12, 0));    // 2h40 paused
    const v = timerView(p(s), ms(L(2026, 3, 2, 12, 3)));
    expect(v.phase).toBe('study');
    expect(v.activeMs).toBe(23 * MIN);
    expect(v.displayMs).toBe(2 * MIN);             // 2 min left of the first focus block
  });
  it('view reports phase, countdown and interval counter', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro' });
    const v = timerView(p(s), ms(L(2026, 3, 2, 9, 27)));
    expect(v).toMatchObject({ phase: 'break', label: 'Break', intervalInCycle: 1, completedIntervals: 1 });
    expect(v.displayMs).toBe(3 * MIN);
  });
  it('custom config is honoured and validated', () => {
    const cfg = { studyMin: 10, breakMin: 2, longBreakMin: 6, intervalsBeforeLong: 2 };
    const s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro', pomodoro: cfg });
    expect(p(s).pomodoro).toEqual(cfg);
    expect(pomodoroPhase(10 * MIN, cfg).phase).toBe('break');
    expect(pomodoroPhase(22 * MIN, cfg).phase).toBe('long-break');   // 10+2+10 = 22
    expect(start(fresh(), L(2026, 3, 2), { mode: 'pomodoro', pomodoro: { ...cfg, studyMin: 0 } }).active!.pomodoro).toEqual(POMODORO_DEFAULT);
  });
});

describe('custom duration', () => {
  it('counts down and stops counting at the target', () => {
    const s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'custom', targetMinutes: 45 });
    expect(timerView(s.active!, ms(L(2026, 3, 2, 9, 15))).displayMs).toBe(30 * MIN);
    expect(timerView(s.active!, ms(L(2026, 3, 2, 9, 15))).targetReached).toBe(false);
    expect(timerView(s.active!, ms(L(2026, 3, 2, 9, 45))).targetReached).toBe(true);
    // left running for hours after the target: study time is capped at the target
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 14, 0)))).toBe(45 * MIN);
    const r = endSession({ timer: s, game: game() }, L(2026, 3, 2, 14, 0));
    expect(r.session!.activeDuration).toBe(45 * 60);
  });
  it('pauses push the target out', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'custom', targetMinutes: 30 });
    s = pauseSession(s, L(2026, 3, 2, 9, 10));
    s = resumeSession(s, L(2026, 3, 2, 9, 40));
    // 10 min before the pause + 20 min after the resume = exactly 30 at 10:00
    expect(timerView(s.active!, ms(L(2026, 3, 2, 9, 59))).targetReached).toBe(false);
    expect(timerView(s.active!, ms(L(2026, 3, 2, 10, 0))).targetReached).toBe(true);
    expect(activeMs(s.active!, ms(L(2026, 3, 2, 10, 0)))).toBe(30 * MIN);
  });
});

describe('categories', () => {
  it('a fresh install seeds no subjects: only the protected "Other" fallback exists', () => {
    expect(DEFAULT_CATEGORIES.map(c => c.name)).toEqual(['Other']);
    expect(defaultTimerState().categories).toEqual([{ id: OTHER_CATEGORY_ID, name: 'Other' }]);
    expect(defaultTimerState().sessions).toEqual([]); expect(defaultTimerState().active).toBeNull();
  });
  it('a save that already has categories keeps them exactly (no silent removal of existing subjects)', () => {
    const saved = { categories: [{ id: 'old-subject', name: 'Old Subject' }, { id: 'other', name: 'Other' }], active: null, sessions: [] };
    expect(parseTimerState(saved).categories).toEqual(saved.categories);
  });
  it('add / rename / delete with validation', () => {
    let s = addCategory(fresh(), '  Operating   Systems ');
    expect(s.categories.at(-1)!.name).toBe('Operating Systems');
    expect(() => addCategory(s, 'operating systems')).toThrow(/exists/);
    expect(() => addCategory(s, '   ')).toThrow(/required/);
    const id = s.categories.at(-1)!.id;
    s = renameCategory(s, id, 'OS');
    expect(s.categories.find(c => c.id === id)!.name).toBe('OS');
    expect(() => renameCategory(s, id, 'reading')).toThrow(/exists/);
    s = deleteCategory(s, id);
    expect(s.categories.find(c => c.id === id)).toBeUndefined();
  });
  it('deleting a category keeps history (moves sessions to Other) and protects Other and the active category', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0), { categoryId: 'reading' });
    expect(() => deleteCategory(s, 'reading')).toThrow(/active/);
    s = endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 30)).timer;
    s = deleteCategory(s, 'reading');
    expect(s.sessions[0].categoryId).toBe('other');
    expect(() => deleteCategory(s, 'other')).toThrow();
  });
  it('duplicate names get unique ids', () => {
    let s = addCategory(fresh(), 'C++');
    s = renameCategory(s, s.categories.at(-1)!.id, 'Systems');
    s = addCategory(s, 'C#');
    expect(new Set(s.categories.map(c => c.id)).size).toBe(s.categories.length);
  });
});

describe('notes and formatting', () => {
  it('notes are trimmed and stored on the record', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0));
    s = setActiveNotes(s, '  solved 12 problems  ');
    expect(endSession({ timer: s, game: game() }, L(2026, 3, 2, 9, 5)).session!.notes).toBe('solved 12 problems');
  });
  it('formatClock / formatDuration', () => {
    expect(formatClock(65_000)).toBe('01:05');
    expect(formatClock(3_725_000)).toBe('1:02:05');
    expect(formatClock(1_200, 'ceil')).toBe('00:02');
    expect(formatDuration(45_000)).toBe('45s');
    expect(formatDuration(12 * MIN)).toBe('12m');
    expect(formatDuration(125 * MIN)).toBe('2h 05m');
  });
  it('study segments carry no overlap with each other', () => {
    let s = start(fresh(), L(2026, 3, 2, 9, 0), { mode: 'pomodoro' });
    s = pauseSession(s, L(2026, 3, 2, 9, 10)); s = resumeSession(s, L(2026, 3, 2, 9, 20));
    const segs = studySegments(s.active!, ms(L(2026, 3, 2, 10, 30)));
    for (let i = 1; i < segs.length; i++) expect(segs[i][0]).toBeGreaterThanOrEqual(segs[i - 1][1]);
  });
});
