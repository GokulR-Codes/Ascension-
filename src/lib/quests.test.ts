import { describe, it, expect } from 'vitest';
import { createQuest, completeQuest, reopenQuest, updateQuest, deleteQuest, nextOccurrence, sortQuests, dueState, totalXP, GameState, validateRecurrence } from './engine';
import { emptyAppData, parseAppData } from './schema';
import { addQuest, editQuest, removeQuest, finishQuest, reopen } from './actions';
import { ACTIVITY_KINDS, logActivity, updateActivity, deleteActivity, activityXp, kindOf } from './activities';
import { L } from './testkit';

const G = (): GameState => ({ quests: [], xpLog: [], completions: [] });
describe('quest creation and validation', () => {
  it('stores priority, deadline, notes; defaults recurrence deadline to today', () => {
    const q = createQuest('  Read ch.3 ', 'HARD', L(2026, 3, 4, 9), { priority: 'URGENT', deadline: '2026-03-10', notes: ' n ' });
    expect(q).toMatchObject({ title: 'Read ch.3', xpReward: 75, priority: 'URGENT', deadline: '2026-03-10', notes: 'n' });
    expect(createQuest('Daily', 'EASY', L(2026, 3, 4, 9), { recurrence: { freq: 'daily', interval: 1 } }).deadline).toBe('2026-03-04');
  });
  it('rejects bad input', () => {
    expect(() => createQuest('x', 'EASY', undefined, { deadline: '2026-13-40' })).toThrow(/deadline/);
    expect(() => createQuest('x'.repeat(121), 'EASY')).toThrow(/too long/);
    expect(() => createQuest('x', 'EASY', undefined, { priority: 'NOPE' as any })).toThrow();
    expect(() => validateRecurrence({ freq: 'daily', interval: 0 })).toThrow(); expect(() => validateRecurrence({ freq: 'weekly', interval: 1, weekdays: [7] })).toThrow();
  });
});
describe('edit and delete', () => {
  it('edits open quests; changing difficulty updates the reward', () => {
    const q = createQuest('a', 'EASY'); let s: GameState = { ...G(), quests: [q] };
    s = updateQuest(s, q.id, { title: 'b', difficulty: 'ELITE', priority: 'HIGH', deadline: '2026-05-01', notes: 'x' });
    expect(s.quests[0]).toMatchObject({ title: 'b', difficulty: 'ELITE', xpReward: 150, priority: 'HIGH', deadline: '2026-05-01', notes: 'x' });
    s = updateQuest(s, q.id, { deadline: null, notes: '' }); expect(s.quests[0].deadline).toBeUndefined(); expect(s.quests[0].notes).toBeUndefined();
    expect(() => updateQuest(s, q.id, { title: '  ' })).toThrow(); expect(() => updateQuest(s, 'nope', { title: 'x' })).toThrow(/not found/);
  });
  it('a finished quest cannot be re-priced (no XP exploit) but can be renamed', () => {
    const q = createQuest('a', 'EASY'); let s: GameState = { ...G(), quests: [q] }; s = completeQuest(s, q.id).state;
    expect(() => updateQuest(s, q.id, { difficulty: 'LEGENDARY' })).toThrow(/cannot change/);
    expect(updateQuest(s, q.id, { title: 'renamed' }).quests[0].title).toBe('renamed');
    expect(() => updateQuest(s, q.id, { recurrence: { freq: 'daily', interval: 1 } })).toThrow();
  });
  it('deleting keeps earned XP and history, and cannot be used to farm', () => {
    const q = createQuest('a', 'HARD'); let s: GameState = { ...G(), quests: [q] }; s = completeQuest(s, q.id).state;
    s = deleteQuest(s, q.id); expect(s.quests).toHaveLength(0); expect(totalXP(s.xpLog)).toBe(75); expect(s.completions).toHaveLength(1);
    expect(() => deleteQuest(s, q.id)).toThrow();
  });
});
describe('completion + duplicate-reward prevention', () => {
  it('pays once, writes one completion, reopen/re-complete pays nothing and adds no completion', () => {
    const q = createQuest('a', 'NORMAL', L(2026, 3, 4, 8)); let s: GameState = { ...G(), quests: [q] };
    s = completeQuest(s, q.id, L(2026, 3, 4, 10)).state;
    s = completeQuest(s, q.id, L(2026, 3, 4, 11)).state;                       // double click
    s = completeQuest(reopenQuest(s, q.id), q.id, L(2026, 3, 5, 9)).state;     // reopen + redo next day
    expect(totalXP(s.xpLog)).toBe(35); expect(s.completions).toHaveLength(1); expect(s.completions![0]).toMatchObject({ date: '2026-03-04', xp: 35 });
  });
  it('completion keeps the due date', () => { const q = createQuest('a', 'EASY', L(2026, 3, 1), { deadline: '2026-03-06' }); const s = completeQuest({ ...G(), quests: [q] }, q.id, L(2026, 3, 5, 9)).state; expect(s.completions![0].due).toBe('2026-03-06'); });
});
describe('recurrence', () => {
  it('daily: next occurrence after today; interval 3', () => {
    expect(nextOccurrence('2026-03-04', { freq: 'daily', interval: 1 }, '2026-03-04')).toBe('2026-03-05');
    expect(nextOccurrence('2026-03-04', { freq: 'daily', interval: 3 }, '2026-03-04')).toBe('2026-03-07');
    expect(nextOccurrence('2026-03-04', { freq: 'daily', interval: 3 }, '2026-03-08')).toBe('2026-03-10');
    expect(nextOccurrence('2026-03-04', { freq: 'daily', interval: 1 }, '2026-03-01')).toBe('2026-03-04');
  });
  it('weekly with weekdays (Mon/Wed/Fri) and every-2-weeks', () => {
    const r = { freq: 'weekly' as const, interval: 1, weekdays: [1, 3, 5] };
    expect(nextOccurrence('2026-03-02', r, '2026-03-02')).toBe('2026-03-04');   // Mon -> Wed
    expect(nextOccurrence('2026-03-02', r, '2026-03-06')).toBe('2026-03-09');   // Fri -> next Mon
    const r2 = { freq: 'weekly' as const, interval: 2 };                         // anchor Wed 4 Mar
    expect(nextOccurrence('2026-03-04', r2, '2026-03-04')).toBe('2026-03-18');
    expect(nextOccurrence('2026-03-04', r2, '2026-03-20')).toBe('2026-04-01');
  });
  it('monthly clamps to month end and keeps the anchor day', () => {
    const r = { freq: 'monthly' as const, interval: 1 };
    expect(nextOccurrence('2026-01-31', r, '2026-01-31')).toBe('2026-02-28'); expect(nextOccurrence('2026-01-31', r, '2026-02-28')).toBe('2026-03-31');
    expect(nextOccurrence('2024-01-31', r, '2024-01-31')).toBe('2024-02-29');
    expect(nextOccurrence('2026-03-15', { freq: 'monthly', interval: 12 }, '2026-03-15')).toBe('2027-03-15');
  });
  it('is correct across a DST change and a year boundary', () => { expect(nextOccurrence('2026-03-07', { freq: 'daily', interval: 1 }, '2026-03-08')).toBe('2026-03-09'); expect(nextOccurrence('2026-12-31', { freq: 'daily', interval: 1 }, '2026-12-31')).toBe('2027-01-01'); });
  it('completing pays per occurrence, advances the deadline, never goes "done", and blocks future occurrences', () => {
    const q = createQuest('Daily review', 'EASY', L(2026, 3, 4, 7), { recurrence: { freq: 'daily', interval: 1 } }); let s: GameState = { ...G(), quests: [q] };
    s = completeQuest(s, q.id, L(2026, 3, 4, 20)).state;
    expect(s.quests[0]).toMatchObject({ status: 'open', deadline: '2026-03-05' }); expect(totalXP(s.xpLog)).toBe(15);
    expect(() => completeQuest(s, q.id, L(2026, 3, 4, 21))).toThrow(/Not due yet/);          // cannot farm tomorrow's occurrence today
    expect(totalXP(s.xpLog)).toBe(15);
    s = completeQuest(s, q.id, L(2026, 3, 5, 8)).state; s = completeQuest(s, q.id, L(2026, 3, 6, 8)).state;
    expect(totalXP(s.xpLog)).toBe(45); expect(s.completions!.map(c => c.due)).toEqual(['2026-03-04', '2026-03-05', '2026-03-06']);
    expect(new Set(s.xpLog.map(t => t.sourceId)).size).toBe(3);
  });
  it('missed days are not back-paid: completing 3 days late pays once and schedules after today', () => {
    const q = createQuest('Daily', 'EASY', L(2026, 3, 1, 7), { recurrence: { freq: 'daily', interval: 1 } });
    const s = completeQuest({ ...G(), quests: [q] }, q.id, L(2026, 3, 4, 9)).state;
    expect(totalXP(s.xpLog)).toBe(15); expect(s.quests[0].deadline).toBe('2026-03-05');
  });
  it('repeating quests cannot be reopened', () => { const q = createQuest('D', 'EASY', L(2026, 3, 1), { recurrence: { freq: 'daily', interval: 1 } }); const s = { ...G(), quests: [q] }; expect(reopenQuest(s, q.id)).toEqual(s); });
});
describe('deadlines, priorities, ordering', () => {
  const mk = (t: string, o: any = {}, status: 'open' | 'done' = 'open') => ({ ...createQuest(t, 'EASY', L(2026, 3, 1), o), status } as any);
  it('dueState', () => { const t = '2026-03-10'; expect(dueState(mk('a', { deadline: '2026-03-09' }), t)).toBe('overdue'); expect(dueState(mk('a', { deadline: t }), t)).toBe('today'); expect(dueState(mk('a', { deadline: '2026-03-11' }), t)).toBe('upcoming'); expect(dueState(mk('a'), t)).toBe('none'); expect(dueState(mk('a', { deadline: '2026-03-09' }, 'done'), t)).toBe('none'); });
  it('sorts overdue first, then deadline, then priority; done last', () => {
    const t = '2026-03-10';
    const qs = [mk('later', { deadline: '2026-03-20' }), mk('nodate'), mk('overdue-low', { deadline: '2026-03-01', priority: 'LOW' }), mk('today-high', { deadline: t, priority: 'HIGH' }), mk('today-urgent', { deadline: t, priority: 'URGENT' }), mk('done', {}, 'done')];
    expect(sortQuests(qs, t).map(q => q.title)).toEqual(['overdue-low', 'today-urgent', 'today-high', 'later', 'nodate', 'done']);
  });
  it('priority never changes XP', () => { expect(createQuest('a', 'HARD', undefined, { priority: 'URGENT' }).xpReward).toBe(createQuest('a', 'HARD', undefined, { priority: 'LOW' }).xpReward); });
});
describe('AppData actions keep every field', () => {
  it('finishing a quest through actions preserves completions, activities, timer and settings', () => {
    let d = emptyAppData(); d = addQuest(d, 'q', 'EASY', {}, L(2026, 3, 4, 8)); const id = d.state.quests[0].id;
    d = logActivity(d, { kind: 'problems', value: 5 }, L(2026, 3, 4, 9)); d = finishQuest(d, id, L(2026, 3, 4, 10));
    expect(d.state.completions).toHaveLength(1); expect(d.activities).toHaveLength(1); expect(d.timer.categories.length).toBeGreaterThan(0);
    d = reopen(d, id); d = editQuest(d, id, { title: 'z' }); d = removeQuest(d, id);
    expect(d.state.completions).toHaveLength(1); expect(d.activities).toHaveLength(1); expect(parseAppData(JSON.parse(JSON.stringify(d))).data).toEqual(d);
  });
});

describe('activities', () => {
  const T = L(2026, 3, 4, 12);
  it('xp = floor(value * rate); paid once through the ledger', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'problems', value: 5, title: 'Graph problems' }, T);
    expect(d.activities[0]).toMatchObject({ kind: 'problems', value: 5, xp: 20, date: '2026-03-04', title: 'Graph problems' });
    expect(d.state.xpLog).toHaveLength(1); expect(d.state.xpLog[0]).toMatchObject({ amount: 20, sourceType: 'activity', sourceId: `problems@2026-03-04#${d.activities[0].id}` });
    expect(activityXp(kindOf('exercise'), 45)).toBe(22);
  });
  it('daily cap per kind: the cap is shared across entries and a capped entry is still recorded', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'exercise', value: 150 }, T);     // 75 xp
    d = logActivity(d, { kind: 'exercise', value: 100, title: 'second' }, L(2026, 3, 4, 13));   // 50 -> only 15 left
    expect(d.activities[0].xp).toBe(15); expect(d.activities[1].xp).toBe(75);
    d = logActivity(d, { kind: 'exercise', value: 60, title: 'third' }, L(2026, 3, 4, 14));
    expect(d.activities[0]).toMatchObject({ xp: 0, value: 60 }); expect(d.state.xpLog.reduce((s, t) => s + t.amount, 0)).toBe(90);
    // next day has a fresh cap
    d = logActivity(d, { kind: 'exercise', value: 60 }, L(2026, 3, 5, 9)); expect(d.activities[0].xp).toBe(30);
  });
  it('rejects a duplicate submit within 10 s but allows the same entry later', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'reading', value: 30 }, T);
    expect(() => logActivity(d, { kind: 'reading', value: 30 }, new Date(Date.parse(T) + 3000).toISOString())).toThrow(/duplicate/);
    expect(logActivity(d, { kind: 'reading', value: 30 }, new Date(Date.parse(T) + 60_000).toISOString()).activities).toHaveLength(2);
  });
  it('validates kind, value, dates', () => {
    const d = emptyAppData();
    expect(() => logActivity(d, { kind: 'nope', value: 5 }, T)).toThrow(/Unknown/); expect(() => logActivity(d, { kind: 'coding', value: 0 }, T)).toThrow(/whole number/);
    expect(() => logActivity(d, { kind: 'coding', value: 2.5 }, T)).toThrow(); expect(() => logActivity(d, { kind: 'coding', value: 601 }, T)).toThrow(/At most/);
    expect(() => logActivity(d, { kind: 'coding', value: 5, date: '2026-03-05' }, T)).toThrow(/future/); expect(() => logActivity(d, { kind: 'coding', value: 5, date: '2025-12-01' }, T)).toThrow(/days back/);
    expect(logActivity(d, { kind: 'coding', value: 5, date: '2026-03-01' }, T).activities[0].date).toBe('2026-03-01');
  });
  it('edit and delete never change paid XP; deleting cannot be used to re-farm', () => {
    let d = emptyAppData(); d = logActivity(d, { kind: 'coding', value: 100 }, T); const id = d.activities[0].id;
    d = updateActivity(d, id, { value: 10, title: 'fixed', notes: 'n' }, T); expect(d.activities[0]).toMatchObject({ value: 10, title: 'fixed', xp: 100 });
    d = deleteActivity(d, id); expect(d.activities).toHaveLength(0); expect(d.state.xpLog[0].amount).toBe(100);
    d = logActivity(d, { kind: 'coding', value: 200 }, L(2026, 3, 4, 15)); expect(d.activities[0].xp).toBe(140);      // deleting did NOT free the 240 daily cap: 100 already paid
    expect(() => deleteActivity(d, 'nope')).toThrow();
  });
  it('every kind has sane settings', () => { for (const k of ACTIVITY_KINDS) { expect(k.maxPerEntry * k.xpPerUnit).toBeGreaterThanOrEqual(1); expect(k.dailyXpCap).toBeGreaterThan(0); } });
});
