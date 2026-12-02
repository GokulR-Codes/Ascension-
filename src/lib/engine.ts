import { dayKey, isDayKey, addDays, diffDays, parseDayKey, weekStart, daysInMonth, pad2 } from './dates';
// ASCENSION progression engine. All XP flows through awardXP(); totals are derived from the ledger.
export type Difficulty = 'EASY' | 'NORMAL' | 'HARD' | 'ELITE' | 'LEGENDARY';
export const QUEST_XP: Record<Difficulty, number> = { EASY: 15, NORMAL: 35, HARD: 75, ELITE: 150, LEGENDARY: 300 };
export const RANKS = [
  { min: 1, id: 'E', name: 'Beginner' }, { min: 5, id: 'D', name: 'Initiate' },
  { min: 10, id: 'C', name: 'Disciplined' }, { min: 20, id: 'B', name: 'Advanced' },
  { min: 35, id: 'A', name: 'Elite' }, { min: 50, id: 'S', name: 'Master' },
  { min: 75, id: 'SS', name: 'Grandmaster' }, { min: 100, id: 'SSS', name: 'Transcendent' },
];
export interface XpTx { id: string; amount: number; reason: string; sourceType: string; sourceId: string; timestamp: string }
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export const PRIORITIES: Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
/** Repeat rule. `weekdays` (0=Sun..6=Sat) only applies to weekly. */
export interface Recurrence { freq: 'daily' | 'weekly' | 'monthly'; interval: number; weekdays?: number[] }
export interface Quest {
  id: string; title: string; difficulty: Difficulty; xpReward: number; status: 'open' | 'done'; createdAt: string; completedAt?: string;
  priority?: Priority; deadline?: string /* day key; for a recurring quest: the current occurrence */; recurrence?: Recurrence; notes?: string; updatedAt?: string;
}
/** Append-only record of a finished quest (or recurring occurrence). Survives quest deletion; feeds contributions. */
export interface QuestCompletion { id: string; questId: string; title: string; difficulty: Difficulty; xp: number; date: string /* local day key */; at: string; due?: string }
export interface GameState { quests: Quest[]; xpLog: XpTx[]; completions?: QuestCompletion[] }

/** XP needed to go from `level` to `level + 1`: 100 × level^1.5 */
export const xpForLevel = (level: number) => Math.round(100 * Math.pow(level, 1.5));
export const totalXP = (log: XpTx[]) => log.reduce((s, t) => s + t.amount, 0);
export function levelInfo(total: number) {
  let level = 1, rem = Math.max(0, total);
  while (rem >= xpForLevel(level)) { rem -= xpForLevel(level); level++; }
  const xpNeeded = xpForLevel(level);
  return { level, xpInto: rem, xpNeeded, pct: (rem / xpNeeded) * 100 };
}
export const rankFor = (level: number) => [...RANKS].reverse().find(r => level >= r.min)!;
export const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export interface AwardInput { amount: number; reason: string; sourceType: string; sourceId: string; timestamp?: string }
/** Appends one ledger entry. Same (sourceType, sourceId) can never pay out twice. */
export function awardXP(log: XpTx[], input: AwardInput) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('XP amount must be a positive number');
  const from = levelInfo(totalXP(log)).level;
  if (log.some(t => t.sourceType === input.sourceType && t.sourceId === input.sourceId)) return { log, tx: null as XpTx | null, from, to: from };
  const tx: XpTx = { id: uid(), amount: input.amount, reason: input.reason, sourceType: input.sourceType, sourceId: input.sourceId, timestamp: input.timestamp ?? new Date().toISOString() };
  const next = [...log, tx];
  return { log: next, tx, from, to: levelInfo(totalXP(next)).level };
}


// ---------------------------------------------------------------- quests
export interface QuestOptions { priority?: Priority; deadline?: string | null; recurrence?: Recurrence | null; notes?: string }
const dkey = (iso: string) => dayKey(Date.parse(iso));

export function validateRecurrence(r: Recurrence): Recurrence {
  if (!['daily', 'weekly', 'monthly'].includes(r.freq)) throw new Error('Unknown repeat type');
  if (!Number.isInteger(r.interval) || r.interval < 1 || r.interval > 365) throw new Error('Repeat interval must be a whole number from 1 to 365');
  const out: Recurrence = { freq: r.freq, interval: r.interval };
  if (r.freq === 'weekly' && r.weekdays?.length) {
    if (!r.weekdays.every(d => Number.isInteger(d) && d >= 0 && d <= 6)) throw new Error('Weekdays must be 0 (Sunday) to 6 (Saturday)');
    out.weekdays = [...new Set(r.weekdays)].sort((a, b) => a - b);
  }
  return out;
}
/** The first occurrence of the repeat rule (anchored at `anchor`) that falls strictly after `after`. */
export function nextOccurrence(anchor: string, rec: Recurrence, after: string): string {
  if (!isDayKey(anchor) || !isDayKey(after)) throw new Error('Invalid date');
  if (rec.freq === 'daily') {
    const gap = diffDays(anchor, after); if (gap < 0) return anchor;
    return addDays(anchor, (Math.floor(gap / rec.interval) + 1) * rec.interval);
  }
  if (rec.freq === 'weekly') {
    const wds = (rec.weekdays?.length ? rec.weekdays : [parseDayKey(anchor).getDay()]).map(d => (d + 6) % 7).sort((a, b) => a - b);   // Monday-based offsets
    const base = weekStart(anchor);
    let w = Math.max(0, Math.floor(diffDays(base, weekStart(after)) / (7 * rec.interval)) - 1);
    for (let n = 0; n < 2000; n++, w++) for (const o of wds) { const d = addDays(base, 7 * rec.interval * w + o); if (d >= anchor && d > after) return d; }
    throw new Error('Could not compute the next repeat date');
  }
  const a = parseDayKey(anchor); const dom = a.getDate();
  const months = (after.slice(0, 4) as unknown as number) * 12 - a.getFullYear() * 12 + (Number(after.slice(5, 7)) - 1 - a.getMonth());
  for (let k = Math.max(0, Math.floor(months / rec.interval) - 1); k < 5000; k++) {
    const t = a.getMonth() + rec.interval * k; const y = a.getFullYear() + Math.floor(t / 12), m = ((t % 12) + 12) % 12;
    const d = `${y}-${pad2(m + 1)}-${pad2(Math.min(dom, daysInMonth(y, m + 1)))}`;
    if (d > after) return d;
  }
  throw new Error('Could not compute the next repeat date');
}

export function createQuest(title: string, difficulty: Difficulty, now = new Date().toISOString(), opts: QuestOptions = {}): Quest {
  const t = title.trim();
  if (!t) throw new Error('Quest title is required');
  if (t.length > 120) throw new Error('Quest title is too long (max 120)');
  if (!(difficulty in QUEST_XP)) throw new Error('Unknown difficulty');
  const q: Quest = { id: uid(), title: t, difficulty, xpReward: QUEST_XP[difficulty], status: 'open', createdAt: now };
  if (opts.priority) { if (!PRIORITIES.includes(opts.priority)) throw new Error('Unknown priority'); q.priority = opts.priority; }
  if (opts.deadline) { if (!isDayKey(opts.deadline)) throw new Error('Invalid deadline'); q.deadline = opts.deadline; }
  if (opts.recurrence) { q.recurrence = validateRecurrence(opts.recurrence); if (!q.deadline) q.deadline = dkey(now); }   // a repeating quest always has a current due date
  if (opts.notes?.trim()) q.notes = opts.notes.trim().slice(0, 1000);
  return q;
}
export interface QuestPatch { title?: string; difficulty?: Difficulty; priority?: Priority; deadline?: string | null; recurrence?: Recurrence | null; notes?: string }
export function updateQuest(s: GameState, id: string, patch: QuestPatch, now = new Date().toISOString()): GameState {
  const q = s.quests.find(x => x.id === id); if (!q) throw new Error('Quest not found');
  const n: Quest = { ...q, updatedAt: now };
  if (patch.title !== undefined) { const t = patch.title.trim(); if (!t) throw new Error('Quest title is required'); if (t.length > 120) throw new Error('Quest title is too long (max 120)'); n.title = t; }
  if (patch.difficulty !== undefined && patch.difficulty !== q.difficulty) {
    if (!(patch.difficulty in QUEST_XP)) throw new Error('Unknown difficulty');
    if (q.status === 'done') throw new Error('The difficulty of a finished quest cannot change (its XP is already paid)');
    n.difficulty = patch.difficulty; n.xpReward = QUEST_XP[patch.difficulty];
  }
  if (patch.priority !== undefined) { if (!PRIORITIES.includes(patch.priority)) throw new Error('Unknown priority'); n.priority = patch.priority; }
  if (patch.deadline !== undefined) { if (patch.deadline === null || patch.deadline === '') delete n.deadline; else if (!isDayKey(patch.deadline)) throw new Error('Invalid deadline'); else n.deadline = patch.deadline; }
  if (patch.recurrence !== undefined) {
    if (patch.recurrence === null) delete n.recurrence;
    else { if (q.status === 'done') throw new Error('A finished quest cannot become repeating. Create a new one.'); n.recurrence = validateRecurrence(patch.recurrence); if (!n.deadline) n.deadline = dkey(now); }
  }
  if (patch.notes !== undefined) { const t = patch.notes.trim().slice(0, 1000); if (t) n.notes = t; else delete n.notes; }
  return { ...s, quests: s.quests.map(x => (x.id === id ? n : x)) };
}
/** Deleting removes the quest only. XP already earned and the completion history stay (no refund, no re-farming). */
export function deleteQuest(s: GameState, id: string): GameState {
  if (!s.quests.some(x => x.id === id)) throw new Error('Quest not found');
  return { ...s, quests: s.quests.filter(x => x.id !== id) };
}
export type DueState = 'overdue' | 'today' | 'upcoming' | 'none';
export const dueState = (q: Quest, today: string): DueState => (!q.deadline ? 'none' : q.deadline < today ? (q.status === 'open' ? 'overdue' : 'none') : q.deadline === today ? 'today' : 'upcoming');
const PR_RANK: Record<Priority, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
/** Open quests first (overdue, then by deadline, then priority, then newest); finished quests last (newest first). */
export function sortQuests(qs: Quest[], today: string): Quest[] {
  const open = qs.filter(q => q.status === 'open').sort((a, b) => {
    const oa = dueState(a, today) === 'overdue' ? 0 : 1, ob = dueState(b, today) === 'overdue' ? 0 : 1; if (oa !== ob) return oa - ob;
    const da = a.deadline ?? '9999-99-99', db = b.deadline ?? '9999-99-99'; if (da !== db) return da < db ? -1 : 1;
    const pa = PR_RANK[a.priority ?? 'MEDIUM'], pb = PR_RANK[b.priority ?? 'MEDIUM']; if (pa !== pb) return pa - pb;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
  const done = qs.filter(q => q.status === 'done').sort((a, b) => Date.parse(b.completedAt ?? b.createdAt) - Date.parse(a.completedAt ?? a.createdAt));
  return [...open, ...done];
}
/**
 * Finish a quest. One-off quest: pays once (sourceId = quest id). Repeating quest: pays once PER OCCURRENCE (sourceId = id@dueDate),
 * records the completion, and moves the deadline to the next occurrence after today. An occurrence can only be finished when it is due or overdue,
 * so future occurrences cannot be farmed early. A completion record is written only when XP was actually paid.
 */
export function completeQuest(s: GameState, id: string, now = new Date().toISOString()) {
  const q = s.quests.find(x => x.id === id);
  if (!q || (q.status === 'done' && !q.recurrence)) return { state: s, result: null };
  const today = dkey(now);
  if (q.recurrence) {
    const due = q.deadline ?? today;
    if (due > today) throw new Error(`Not due yet. This repeating quest is next due on ${due}.`);
    const result = awardXP(s.xpLog, { amount: q.xpReward, reason: `Quest: ${q.title}`, sourceType: 'quest', sourceId: `${q.id}@${due}`, timestamp: now });
    const next = nextOccurrence(due, q.recurrence, due > today ? due : today);
    const completions = result.tx ? [...(s.completions ?? []), { id: uid(), questId: q.id, title: q.title, difficulty: q.difficulty, xp: result.tx.amount, date: today, at: now, due }] : s.completions;
    return { state: { ...s, xpLog: result.log, completions, quests: s.quests.map(x => (x.id === id ? { ...x, deadline: next, completedAt: now, updatedAt: now } : x)) }, result };
  }
  const result = awardXP(s.xpLog, { amount: q.xpReward, reason: `Quest: ${q.title}`, sourceType: 'quest', sourceId: q.id, timestamp: now });
  const completions = result.tx ? [...(s.completions ?? []), { id: uid(), questId: q.id, title: q.title, difficulty: q.difficulty, xp: result.tx.amount, date: today, at: now, ...(q.deadline ? { due: q.deadline } : {}) }] : s.completions;
  return { state: { ...s, xpLog: result.log, completions, quests: s.quests.map(x => (x.id === id ? { ...x, status: 'done' as const, completedAt: now } : x)) }, result };
}
/** Reopening never refunds XP; re-completing never pays again (anti-farming). Repeating quests are never "done", so they cannot be reopened. */
export const reopenQuest = (s: GameState, id: string): GameState =>
  ({ ...s, quests: s.quests.map(x => (x.id === id && !x.recurrence ? { ...x, status: 'open' as const, completedAt: undefined } : x)) });

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function describeRecurrence(r: Recurrence): string {
  const n = r.interval;
  if (r.freq === 'daily') return n === 1 ? 'Every day' : `Every ${n} days`;
  if (r.freq === 'weekly') return `${n === 1 ? 'Every week' : `Every ${n} weeks`}${r.weekdays?.length ? ` on ${[...r.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => WD[d]).join(', ')}` : ''}`;
  return n === 1 ? 'Every month' : `Every ${n} months`;
}
/** "Due today", "Overdue by 2 days", "Due in 3 days", "Due Mar 14". */
export function describeDue(deadline: string, today: string): string {
  const d = diffDays(today, deadline);
  if (d === 0) return 'Due today'; if (d === 1) return 'Due tomorrow'; if (d === -1) return 'Overdue by 1 day';
  if (d < 0) return `Overdue by ${-d} days`; if (d <= 14) return `Due in ${d} days`;
  return `Due ${parseDayKey(deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: parseDayKey(deadline).getFullYear() === parseDayKey(today).getFullYear() ? undefined : 'numeric' })}`;
}
