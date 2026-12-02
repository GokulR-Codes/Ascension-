// Manual activity logging. Every activity is a real record that feeds XP, contributions, achievements and attributes.
// XP rules: floor(value * xpPerUnit), capped per kind per day (dailyXpCap) so logging cannot be farmed; paid once through awardXP (sourceType "activity").
// Editing or deleting an activity never changes XP already paid (no refunds, no re-pay).
import { awardXP, uid, XpTx } from './engine';
import { dayKey, addDays, isDayKey } from './dates';
import type { AppData } from './schema';

export type AttributeId = 'intellect' | 'discipline' | 'focus' | 'endurance' | 'vitality';
export interface Activity {
  id: string; kind: string; title: string;
  value: number;                 // minutes or count, depending on the kind's unit
  date: string;                  // local day key the activity belongs to
  createdAt: string; xp: number; notes: string;
}
export interface ActivityKind { id: string; name: string; unit: 'minutes' | 'count'; xpPerUnit: number; maxPerEntry: number; dailyXpCap: number; countsAsStudy: boolean; attribute: AttributeId; hint: string }
export const ACTIVITY_KINDS: ActivityKind[] = [
  { id: 'offline-study', name: 'Offline study', unit: 'minutes', xpPerUnit: 1, maxPerEntry: 600, dailyXpCap: 240, countsAsStudy: true, attribute: 'intellect', hint: 'Study away from the timer: lectures, books, class.' },
  { id: 'coding', name: 'Coding / project work', unit: 'minutes', xpPerUnit: 1, maxPerEntry: 600, dailyXpCap: 240, countsAsStudy: true, attribute: 'intellect', hint: 'Hands-on building time.' },
  { id: 'problems', name: 'Problems solved', unit: 'count', xpPerUnit: 4, maxPerEntry: 200, dailyXpCap: 200, countsAsStudy: false, attribute: 'focus', hint: 'Practice problems, exercises, contest tasks.' },
  { id: 'exercise', name: 'Exercise', unit: 'minutes', xpPerUnit: 0.5, maxPerEntry: 300, dailyXpCap: 90, countsAsStudy: false, attribute: 'vitality', hint: 'Workout, run, sport, yoga.' },
  { id: 'reading', name: 'Reading', unit: 'minutes', xpPerUnit: 0.5, maxPerEntry: 300, dailyXpCap: 90, countsAsStudy: false, attribute: 'intellect', hint: 'Books, papers, articles.' },
  { id: 'other', name: 'Other', unit: 'count', xpPerUnit: 2, maxPerEntry: 50, dailyXpCap: 40, countsAsStudy: false, attribute: 'discipline', hint: 'Anything else worth recording.' },
];
export const kindOf = (id: string): ActivityKind => ACTIVITY_KINDS.find(k => k.id === id) ?? { id, name: id, unit: 'count', xpPerUnit: 0, maxPerEntry: 1e6, dailyXpCap: 0, countsAsStudy: false, attribute: 'discipline', hint: '' };
export const MAX_BACKDATE_DAYS = 60, DUPLICATE_WINDOW_MS = 10_000;
export interface ActivityInput { kind: string; value: number; title?: string; date?: string; notes?: string }

export function activityXp(kind: ActivityKind, value: number) { return Math.floor(value * kind.xpPerUnit); }
export function checkActivityInput(input: ActivityInput, todayKey: string): { kind: ActivityKind; date: string } {
  const kind = ACTIVITY_KINDS.find(k => k.id === input.kind); if (!kind) throw new Error('Unknown activity type');
  if (!Number.isInteger(input.value) || input.value < 1) throw new Error(`Enter a whole number of ${kind.unit} (1 or more)`);
  if (input.value > kind.maxPerEntry) throw new Error(`At most ${kind.maxPerEntry} ${kind.unit} per entry for ${kind.name}`);
  const date = input.date ?? todayKey; if (!isDayKey(date)) throw new Error('Invalid date');
  if (date > todayKey) throw new Error('Activities cannot be logged for a future day');
  if (date < addDays(todayKey, -MAX_BACKDATE_DAYS)) throw new Error(`Activities can be logged up to ${MAX_BACKDATE_DAYS} days back`);
  return { kind, date };
}
/**
 * XP already paid for this kind on this day, used for the daily cap. Read from the XP LEDGER (sourceId = "kind@date#id"), not from the
 * activity list, so deleting an activity can never free its cap and be re-farmed.
 */
export const paidForKindOnDay = (log: XpTx[], kindId: string, date: string) => log.filter(t => t.sourceType === 'activity' && t.sourceId.startsWith(`${kindId}@${date}#`)).reduce((s, t) => s + t.amount, 0);

export function logActivity(d: AppData, input: ActivityInput, now: string = new Date().toISOString()): AppData {
  const today = dayKey(Date.parse(now));
  const { kind, date } = checkActivityInput(input, today);
  const title = (input.title ?? '').trim().slice(0, 80) || kind.name;
  const notes = (input.notes ?? '').trim().slice(0, 1000);
  // Duplicate-submit guard (double click / Enter twice): identical entry within 10 s is rejected.
  if (d.activities.some(a => a.kind === kind.id && a.date === date && a.value === input.value && a.title === title && Math.abs(Date.parse(now) - Date.parse(a.createdAt)) < DUPLICATE_WINDOW_MS))
    throw new Error('That looks like a duplicate of the entry you just logged');
  const id = uid();
  const room = Math.max(0, kind.dailyXpCap - paidForKindOnDay(d.state.xpLog, kind.id, date));
  const xp = Math.min(activityXp(kind, input.value), room);
  let log = d.state.xpLog;
  if (xp > 0) { const r = awardXP(log, { amount: xp, reason: `${kind.name}: ${title} · ${input.value} ${kind.unit === 'minutes' ? 'min' : ''}`.trim(), sourceType: 'activity', sourceId: `${kind.id}@${date}#${id}`, timestamp: now }); log = r.log; }
  const a: Activity = { id, kind: kind.id, title, value: input.value, date, createdAt: now, xp, notes };
  return { ...d, activities: [a, ...d.activities], state: { ...d.state, xpLog: log } };
}
/** Edit the record only. XP paid at logging time never changes. */
export function updateActivity(d: AppData, id: string, patch: Partial<Pick<ActivityInput, 'value' | 'title' | 'date' | 'notes'>>, now: string = new Date().toISOString()): AppData {
  const a = d.activities.find(x => x.id === id); if (!a) throw new Error('Activity not found');
  const { kind, date } = checkActivityInput({ kind: a.kind, value: patch.value ?? a.value, date: patch.date ?? a.date }, dayKey(Date.parse(now)));
  const n: Activity = { ...a, value: patch.value ?? a.value, date, title: patch.title !== undefined ? patch.title.trim().slice(0, 80) || kind.name : a.title, notes: patch.notes !== undefined ? patch.notes.trim().slice(0, 1000) : a.notes };
  return { ...d, activities: d.activities.map(x => (x.id === id ? n : x)) };
}
export function deleteActivity(d: AppData, id: string): AppData {
  if (!d.activities.some(x => x.id === id)) throw new Error('Activity not found');
  return { ...d, activities: d.activities.filter(x => x.id !== id) };
}
