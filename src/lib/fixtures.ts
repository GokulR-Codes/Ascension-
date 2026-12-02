// Test fixtures shared by the Phase 4+ tests. Not shipped to the UI.
import { emptyAppData, AppData } from './schema';
import { startSession, endSession } from './timer';
import { logActivity } from './activities';
import { addQuest, finishQuest } from './actions';
import { Difficulty } from './engine';
import { addDays } from './dates';
import { L, TEST_CATEGORIES } from './testkit';

export const MIN = 60_000;
export const NOW = new Date(2026, 2, 10, 15, 0).getTime();   // 10 March 2026 15:00 local
export const NOW_ISO = new Date(NOW).toISOString();
export const TODAY = '2026-03-10';
/** Finished stopwatch session on a local day. */
export const study = (d: AppData, day: string, h: number, mi: number, mins: number, id = `s-${day}-${h}-${mi}`, categoryId = 'math'): AppData => {
  const [y, mo, dd] = day.split('-').map(Number);
  // Fresh saves have only "Other": register the category on first use (before "Other", as in a real save).
  const has = d.timer.categories.some(c => c.id === categoryId);
  const cats = has ? d.timer.categories : [...d.timer.categories.filter(c => c.id !== 'other'), TEST_CATEGORIES.find(c => c.id === categoryId) ?? { id: categoryId, name: categoryId }, ...d.timer.categories.filter(c => c.id === 'other')];
  const t = startSession({ ...d.timer, categories: cats }, { categoryId, mode: 'stopwatch', id }, L(y, mo, dd, h, mi));
  const e = endSession({ timer: t, game: d.state }, new Date(new Date(y, mo - 1, dd, h, mi).getTime() + mins * MIN).toISOString());
  return { ...d, timer: e.timer, state: { ...d.state, ...e.game } };
};
export const quest = (d: AppData, day: string, diff: Difficulty = 'EASY', title = `q-${Math.random()}`): AppData => {
  const [y, mo, dd] = day.split('-').map(Number);
  const a = addQuest(d, title, diff, {}, L(y, mo, dd, 8)); return finishQuest(a, a.state.quests[0].id, L(y, mo, dd, 20));
};
export const act = (d: AppData, day: string, kind: string, value: number): AppData => { const [y, mo, dd] = day.split('-').map(Number); return logActivity(d, { kind, value, date: day, title: `${kind}-${Math.random()}` }, L(y, mo, dd, 21)); };
/** `n` consecutive active days ending on `end` (each day: one 10-minute study session). */
export const streakDays = (d: AppData, end: string, n: number): AppData => { let x = d; for (let i = n - 1; i >= 0; i--) x = study(x, addDays(end, -i), 9, 0, 10); return x; };
export { emptyAppData };
