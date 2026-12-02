// ASCENSION study timer. Pure TypeScript, no UI, no storage, no setInterval.
//
// DESIGN: the clock is never "counted". A session stores `startedAt` plus a list of pause/resume
// timestamps. Every duration is recomputed from those timestamps and `now`, so it is correct after a
// page refresh, a browser restart, or a throttled background tab.
//
// WHAT COUNTS AS STUDY TIME: only "study segments" (wall-clock spans). Paused time is excluded, and
// in Pomodoro mode break time is excluded too. Everything else (activeDuration, today/week/month
// totals, the midnight split, XP) is derived from the study segments.
import { awardXP, GameState, uid } from './engine';

const SEC = 1000;
const MIN = 60 * SEC;
/** [startMs, endMs) in epoch milliseconds. */
export type Span = [number, number];

export type TimerMode = 'stopwatch' | 'pomodoro' | 'custom';
export type SessionStatus = 'active' | 'paused' | 'completed';
export type Phase = 'study' | 'break' | 'long-break';

export interface PomodoroConfig { studyMin: number; breakMin: number; longBreakMin: number; intervalsBeforeLong: number }
/** 25 min study / 5 min break / long break (15 min) after every 4th study interval. */
export const POMODORO_DEFAULT: PomodoroConfig = { studyMin: 25, breakMin: 5, longBreakMin: 15, intervalsBeforeLong: 4 };

/** A quest (the Phase 3 name for a study category). `color`, `icon` and `archived` are OPTIONAL so every older save stays valid unchanged. */
export interface StudyCategory { id: string; name: string; color?: string; icon?: string; archived?: boolean }
/** A mid-session change of quest: everything before `at` belongs to the previous quest. Stored on the session, never as a second session. */
export interface QuestSwitch { at: string; categoryId: string }
/** The protected fallback quest is stored as id `other` / name `Other` (kept so old saves and tests are untouched) but shown as "General". */
export const GENERAL_NAME = 'General';
export const questName = (c?: { id: string; name: string } | null) => (!c || c.id === OTHER_CATEGORY_ID ? GENERAL_NAME : c.name);
export const OTHER_CATEGORY_ID = 'other';
/**
 * A fresh install ships NO subjects: only the protected "Other" fallback exists. (Earlier builds seeded the
 * previous owner's personal subject list here; that was removed in the Phase 1 personal-data cleanup.)
 * Saves that already contain categories keep them untouched: parseTimerState() only uses this list when a save has no category list at all.
 */
export const DEFAULT_CATEGORIES: StudyCategory[] = [
  { id: OTHER_CATEGORY_ID, name: 'Other' },
];

export interface TimerEvent { type: 'pause' | 'resume'; at: string }
/** The single in-progress session. Persisted so it survives refresh / restart. */
export interface ActiveSession {
  id: string; categoryId: string; mode: TimerMode; startedAt: string; events: TimerEvent[]; notes: string;
  targetMinutes?: number;      // custom mode only
  pomodoro?: PomodoroConfig;   // pomodoro mode only
  switches?: QuestSwitch[];    // mid-session quest changes (Phase 3); absent when the quest never changed
}
/** A finished session. `activeDuration` is whole SECONDS of study time (pauses and breaks excluded). */
export interface StudySession {
  id: string; categoryId: string; startTime: string; endTime: string; activeDuration: number;
  status: 'completed'; notes: string; xpAwarded: number; mode: TimerMode;
  /** Study-only wall-clock spans as ISO pairs; lets stats attribute time to the right local day. */
  segments: [string, string][];
  /** Mid-session quest changes (Phase 3). `categoryId` stays the quest the session STARTED on. */
  switches?: QuestSwitch[];
}
export interface TimerState { categories: StudyCategory[]; active: ActiveSession | null; sessions: StudySession[] }
export const defaultTimerState = (): TimerState => ({ categories: DEFAULT_CATEGORIES.map(c => ({ ...c })), active: null, sessions: [] });

const t = (iso: string) => Date.parse(iso);
const sumSpans = (s: Span[]) => s.reduce((a, [x, y]) => a + (y - x), 0);

// ---------------------------------------------------------------- core time math

/** Wall-clock spans during which the clock was running (not paused). Tolerates a clock that moves backwards. */
export function runIntervals(a: ActiveSession, nowMs: number): Span[] {
  const out: Span[] = [];
  let open: number | null = t(a.startedAt);
  let last = open;
  for (const e of a.events) {
    const at = Math.max(t(e.at), last);            // never go backwards
    if (e.type === 'pause' && open !== null) { out.push([open, at]); open = null; last = at; }
    else if (e.type === 'resume' && open === null) { open = at; last = at; }
    // a pause while paused, or resume while running, is ignored
  }
  if (open !== null) out.push([open, Math.max(nowMs, open)]);
  return out.filter(([s, e]) => e > s);
}

/** Spans in RUNNING time (pauses removed) that count as study. Pomodoro breaks are left out. */
function studyRunSpans(a: ActiveSession, totalRunMs: number): Span[] {
  if (totalRunMs <= 0) return [];
  if (a.mode === 'stopwatch') return [[0, totalRunMs]];
  if (a.mode === 'custom') { const cap = Math.min(totalRunMs, (a.targetMinutes ?? 0) * MIN); return cap > 0 ? [[0, cap]] : []; }
  const c = a.pomodoro ?? POMODORO_DEFAULT;
  const study = c.studyMin * MIN, brk = c.breakMin * MIN, long = c.longBreakMin * MIN;
  const spans: Span[] = [];
  let pos = 0, i = 0;
  while (pos < totalRunMs) {
    spans.push([pos, Math.min(pos + study, totalRunMs)]);
    pos += study;
    if (pos >= totalRunMs) break;
    pos += (i + 1) % c.intervalsBeforeLong === 0 ? long : brk;
    i++;
  }
  return spans;
}

/** Study-only wall-clock spans of the session as of `nowMs`. */
export function studySegments(a: ActiveSession, nowMs: number): Span[] {
  const runs = runIntervals(a, nowMs);
  const spans = studyRunSpans(a, sumSpans(runs));
  const out: Span[] = [];
  let offset = 0;
  for (const [s, e] of runs) {
    const len = e - s;
    for (const [a0, b0] of spans) {
      const lo = Math.max(a0, offset), hi = Math.min(b0, offset + len);
      if (hi > lo) out.push([s + (lo - offset), s + (hi - offset)]);
    }
    offset += len;
  }
  return out;
}

export const activeMs = (a: ActiveSession, nowMs: number) => sumSpans(studySegments(a, nowMs));
export const sessionStatus = (a: ActiveSession): 'active' | 'paused' => (a.events.length && a.events[a.events.length - 1].type === 'pause' ? 'paused' : 'active');

/** Where a Pomodoro is at `runMs` of running time. */
export function pomodoroPhase(runMs: number, c: PomodoroConfig = POMODORO_DEFAULT) {
  const study = c.studyMin * MIN;
  let pos = 0, i = 0;
  for (;;) {
    if (runMs < pos + study) return { phase: 'study' as Phase, index: i + 1, intervalInCycle: (i % c.intervalsBeforeLong) + 1, elapsedMs: runMs - pos, lengthMs: study };
    pos += study;
    const long = (i + 1) % c.intervalsBeforeLong === 0;
    const len = (long ? c.longBreakMin : c.breakMin) * MIN;
    if (runMs < pos + len) return { phase: (long ? 'long-break' : 'break') as Phase, index: i + 1, intervalInCycle: (i % c.intervalsBeforeLong) + 1, elapsedMs: runMs - pos, lengthMs: len };
    pos += len; i++;
  }
}

/** Everything the UI needs to draw the running clock. Pure function of (session, now). */
export function timerView(a: ActiveSession, nowMs: number) {
  const runMs = sumSpans(runIntervals(a, nowMs));
  const study = activeMs(a, nowMs);
  const status = sessionStatus(a);
  let phase: Phase | null = null, displayMs = study, label = 'Elapsed', targetReached = false, intervalInCycle = 0, completedIntervals = 0;
  if (a.mode === 'custom') {
    const target = (a.targetMinutes ?? 0) * MIN;
    displayMs = Math.max(0, target - study); label = 'Remaining'; targetReached = study >= target;
  } else if (a.mode === 'pomodoro') {
    const cfg = a.pomodoro ?? POMODORO_DEFAULT;
    const p = pomodoroPhase(runMs, cfg);
    phase = p.phase; intervalInCycle = p.intervalInCycle; completedIntervals = p.phase === 'study' ? p.index - 1 : p.index;
    displayMs = p.lengthMs - p.elapsedMs; label = p.phase === 'study' ? 'Focus' : p.phase === 'break' ? 'Break' : 'Long break';
  }
  return { status, runMs, activeMs: study, phase, displayMs, label, targetReached, intervalInCycle, completedIntervals };
}

// ---------------------------------------------------------------- XP (documented formula)
/**
 * STUDY XP FORMULA
 *   base  = 1 XP per FULL active minute (study time only; pauses and breaks never count)
 *           capped at 240 XP per session (4 h), so a forgotten running timer cannot farm XP
 *   bonus = +10 XP "focus bonus" if the session has at least 25 active minutes
 *   Sessions shorter than 1 active minute earn 0 XP. Max per session: 250 XP.
 * XP is paid once per session id through awardXP(sourceType "study"), which dedupes.
 */
export const XP_PER_MINUTE = 1, XP_MINUTE_CAP = 240, FOCUS_BONUS_MIN = 25, FOCUS_BONUS_XP = 10;
export function computeStudyXp(activeSeconds: number): number {
  const m = Math.floor(Math.max(0, activeSeconds) / 60);
  if (m < 1) return 0;
  return Math.min(m * XP_PER_MINUTE, XP_MINUTE_CAP) + (m >= FOCUS_BONUS_MIN ? FOCUS_BONUS_XP : 0);
}

// ---------------------------------------------------------------- lifecycle
const cleanNotes = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 500) : '');
const iso = (now: string | number) => new Date(now).toISOString();

export interface StartInput { categoryId: string; mode: TimerMode; targetMinutes?: number; pomodoro?: PomodoroConfig; notes?: string; id?: string }
/** Only one session may be active. Throws if one already is, or on invalid input. */
export function startSession(s: TimerState, input: StartInput, now: string = new Date().toISOString()): TimerState {
  if (s.active) throw new Error('A study session is already in progress');
  const startCat = s.categories.find(c => c.id === input.categoryId);
  if (!startCat) throw new Error('Unknown study category');
  if (startCat.archived) throw new Error('That quest is archived');
  if (!['stopwatch', 'pomodoro', 'custom'].includes(input.mode)) throw new Error('Unknown timer mode');
  if (Number.isNaN(t(now))) throw new Error('Invalid start time');
  const a: ActiveSession = { id: input.id ?? uid(), categoryId: input.categoryId, mode: input.mode, startedAt: iso(t(now)), events: [], notes: cleanNotes(input.notes) };
  if (input.mode === 'custom') {
    const m = input.targetMinutes;
    if (!Number.isFinite(m) || (m as number) < 1 || (m as number) > 1440) throw new Error('Custom duration must be between 1 and 1440 minutes');
    a.targetMinutes = Math.round(m as number);
  }
  if (input.mode === 'pomodoro') a.pomodoro = validPomodoro(input.pomodoro) ?? { ...POMODORO_DEFAULT };
  return { ...s, active: a };
}
function validPomodoro(p: unknown): PomodoroConfig | null {
  const c = p as PomodoroConfig;
  if (!c || ![c.studyMin, c.breakMin, c.longBreakMin, c.intervalsBeforeLong].every(n => Number.isFinite(n) && n >= 1 && n <= 600)) return null;
  return { studyMin: c.studyMin, breakMin: c.breakMin, longBreakMin: c.longBreakMin, intervalsBeforeLong: Math.floor(c.intervalsBeforeLong) };
}
/** Pause/resume are idempotent: a double click or a stale tab changes nothing. */
export function pauseSession(s: TimerState, now: string = new Date().toISOString()): TimerState {
  if (!s.active || sessionStatus(s.active) === 'paused') return s;
  return { ...s, active: { ...s.active, events: [...s.active.events, { type: 'pause', at: iso(t(now)) }] } };
}
export function resumeSession(s: TimerState, now: string = new Date().toISOString()): TimerState {
  if (!s.active || sessionStatus(s.active) === 'active') return s;
  return { ...s, active: { ...s.active, events: [...s.active.events, { type: 'resume', at: iso(t(now)) }] } };
}
export const setActiveNotes = (s: TimerState, notes: string): TimerState => (s.active ? { ...s, active: { ...s.active, notes: cleanNotes(notes) } } : s);
/** Throw the active session away without recording it or paying XP (e.g. accidental start). */
export const discardSession = (s: TimerState): TimerState => (s.active ? { ...s, active: null } : s);

export interface EndResult { timer: TimerState; game: GameState; session: StudySession | null; award: ReturnType<typeof awardXP> | null }
/**
 * Finish the active session: write one record and pay XP through awardXP(). Idempotent: ending twice,
 * or a session id that is already recorded / already paid, can never create a second record or second payout.
 */
export function endSession(app: { timer: TimerState; game: GameState }, now: string = new Date().toISOString()): EndResult {
  const a = app.timer.active;
  if (!a) return { ...app, session: null, award: null };
  const nowMs = Math.max(t(now), t(a.startedAt));
  const segs = studySegments(a, nowMs);
  const seconds = Math.floor(sumSpans(segs) / SEC);
  const cat = app.timer.categories.find(c => c.id === a.categoryId)?.name ?? 'Other';
  const prior = app.game.xpLog.find(x => x.sourceType === 'study' && x.sourceId === a.id);
  let game = app.game, award: EndResult['award'] = null, xpAwarded = prior?.amount ?? 0;
  const xp = computeStudyXp(seconds);
  if (!prior && xp > 0) {
    award = awardXP(game.xpLog, { amount: xp, reason: `Study: ${cat} · ${formatDuration(seconds * SEC)}`, sourceType: 'study', sourceId: a.id, timestamp: iso(nowMs) });
    game = { ...game, xpLog: award.log }; xpAwarded = award.tx ? xp : 0;
  }
  const session: StudySession = {
    id: a.id, categoryId: a.categoryId, startTime: a.startedAt, endTime: iso(nowMs), activeDuration: seconds, status: 'completed',
    notes: a.notes, xpAwarded, mode: a.mode, segments: segs.map(([x, y]) => [iso(x), iso(y)] as [string, string]),
    ...(a.switches?.length ? { switches: a.switches.map(w => ({ ...w })) } : {}),
  };
  const existing = app.timer.sessions.find(x => x.id === a.id);
  const sessions = existing ? app.timer.sessions : [...app.timer.sessions, session];
  return { timer: { ...app.timer, active: null, sessions }, game, session: existing ?? session, award };
}

// ---------------------------------------------------------------- statistics (local time)
export const startOfDay = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
/** Weeks start on Monday. */
export const startOfWeek = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
export const startOfMonth = (ms: number) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
import { dayKey } from './dates';
export { dayKey };

/** Every study span: finished sessions plus the live active session. */
export function allSegments(s: TimerState, nowMs: number): Span[] {
  const out: Span[] = [];
  for (const x of s.sessions) for (const [a, b] of x.segments) out.push([t(a), t(b)]);
  if (s.active) out.push(...studySegments(s.active, nowMs));
  return out;
}
export const overlapMs = (segs: Span[], from: number, to: number) => segs.reduce((a, [x, y]) => a + Math.max(0, Math.min(y, to) - Math.max(x, from)), 0);
export function studyMsBetween(s: TimerState, fromMs: number, toMs: number, nowMs: number) { return overlapMs(allSegments(s, nowMs), fromMs, toMs); }
/** Study ms per local calendar day (YYYY-MM-DD). A session crossing midnight is split between the two days. */
export function splitByLocalDay(segs: Span[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [s, e] of segs) {
    let cur = s;
    while (cur < e) {
      const d = new Date(cur);
      const next = Math.min(e, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime());
      out[dayKey(cur)] = (out[dayKey(cur)] ?? 0) + (next - cur);
      cur = next;
    }
  }
  return out;
}
export function studySummary(s: TimerState, nowMs: number) {
  const segs = allSegments(s, nowMs);
  return {
    today: overlapMs(segs, startOfDay(nowMs), nowMs), week: overlapMs(segs, startOfWeek(nowMs), nowMs),
    month: overlapMs(segs, startOfMonth(nowMs), nowMs), lifetime: sumSpans(segs),
  };
}

// ---------------------------------------------------------------- categories
const cleanName = (n: string) => { const v = (n ?? '').trim().replace(/\s+/g, ' '); if (!v) throw new Error('Category name is required'); if (v.length > 40) throw new Error('Category name is too long (max 40)'); return v; };
const dupe = (cs: StudyCategory[], name: string, exceptId?: string) => cs.some(c => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());
export interface QuestStyle { color?: string | null; icon?: string | null }
const cleanColor = (c: unknown) => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim().toLowerCase() : undefined);
const cleanIcon = (i: unknown) => (typeof i === 'string' && i.trim() ? [...i.trim()].slice(0, 4).join('') : undefined);
const styleFields = (st?: QuestStyle) => { const color = cleanColor(st?.color), icon = cleanIcon(st?.icon); return { ...(color ? { color } : {}), ...(icon ? { icon } : {}) }; };
const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat';
export function addCategory(s: TimerState, name: string, style?: QuestStyle): TimerState {
  const n = cleanName(name);
  if (dupe(s.categories, n)) throw new Error('A category with that name already exists');
  let id = slug(n); while (s.categories.some(c => c.id === id)) id = `${slug(n)}-${uid().slice(0, 6)}`;
  return { ...s, categories: [...s.categories, { id, name: n, ...styleFields(style) }] };
}
export function renameCategory(s: TimerState, id: string, name: string): TimerState {
  if (!s.categories.some(c => c.id === id)) throw new Error('Unknown study category');
  const n = cleanName(name);
  if (dupe(s.categories, n, id)) throw new Error('A category with that name already exists');
  return { ...s, categories: s.categories.map(c => (c.id === id ? { ...c, name: n } : c)) };
}
/** "Other" is the protected fallback. Deleting a category keeps its history by moving sessions to "Other". */
export function deleteCategory(s: TimerState, id: string): TimerState {
  if (id === OTHER_CATEGORY_ID) throw new Error('"Other" cannot be deleted');
  if (!s.categories.some(c => c.id === id)) throw new Error('Unknown study category');
  if (s.active && (s.active.categoryId === id || s.active.switches?.some(w => w.categoryId === id))) throw new Error('End the active session before deleting its category');
  const remap = (w: QuestSwitch) => (w.categoryId === id ? { ...w, categoryId: OTHER_CATEGORY_ID } : w);
  return { ...s, categories: s.categories.filter(c => c.id !== id), sessions: s.sessions.map(x => ({ ...x, categoryId: x.categoryId === id ? OTHER_CATEGORY_ID : x.categoryId, ...(x.switches ? { switches: x.switches.map(remap) } : {}) })) };
}
/** Rename and/or restyle a quest. `null` clears colour/icon. The protected General quest may be restyled but not archived. */
export function updateQuest(s: TimerState, id: string, patch: { name?: string } & QuestStyle): TimerState {
  const cur = s.categories.find(c => c.id === id); if (!cur) throw new Error('Unknown study category');
  let next: StudyCategory = { ...cur };
  if (patch.name !== undefined) { const n = cleanName(patch.name); if (dupe(s.categories, n, id)) throw new Error('A category with that name already exists'); next.name = n; }
  if (patch.color !== undefined) { const c = cleanColor(patch.color); if (c) next.color = c; else delete next.color; }
  if (patch.icon !== undefined) { const i = cleanIcon(patch.icon); if (i) next.icon = i; else delete next.icon; }
  return { ...s, categories: s.categories.map(c => (c.id === id ? next : c)) };
}
/** Archive hides a quest from the pickers but keeps all its history. General cannot be archived, nor a quest that is running. */
export function setQuestArchived(s: TimerState, id: string, archived: boolean): TimerState {
  const cur = s.categories.find(c => c.id === id); if (!cur) throw new Error('Unknown study category');
  if (archived && id === OTHER_CATEGORY_ID) throw new Error('General cannot be archived');
  if (archived && s.active && (s.active.categoryId === id || currentQuestId(s.active) === id)) throw new Error('End the active session before archiving its quest');
  const next = { ...cur }; if (archived) next.archived = true; else delete next.archived;
  return { ...s, categories: s.categories.map(c => (c.id === id ? next : c)) };
}

// ---------------------------------------------------------------- quests inside a running session (Phase 3)
/** The quest the running session is on right now (the last switch, else the one it started on). */
export const currentQuestId = (a: { categoryId: string; switches?: QuestSwitch[] }) => (a.switches?.length ? a.switches[a.switches.length - 1].categoryId : a.categoryId);
/**
 * Change quest mid-session. Nothing is split into a second session (so XP is still paid once, from the whole session):
 * the switch time is recorded and per-quest time is derived from it by questSpans(), so no second is lost or counted twice.
 * Allowed while paused. A switch can never be earlier than the start, a pause/resume, or the previous switch.
 */
export function switchQuest(s: TimerState, categoryId: string, now: string = new Date().toISOString()): TimerState {
  const a = s.active; if (!a) throw new Error('No study session is in progress');
  const cat = s.categories.find(c => c.id === categoryId); if (!cat) throw new Error('Unknown study category');
  if (cat.archived) throw new Error('That quest is archived');
  if (Number.isNaN(t(now))) throw new Error('Invalid switch time');
  if (currentQuestId(a) === categoryId) return s;
  const last = Math.max(t(a.startedAt), ...a.events.map(e => t(e.at)), ...(a.switches ?? []).map(w => t(w.at)));
  return { ...s, active: { ...a, switches: [...(a.switches ?? []), { at: iso(Math.max(t(now), last)), categoryId }] } };
}
/** Split study spans at the switch times and label each piece with its quest. The pieces always add up to exactly the input spans. */
export function questSpans(baseCategoryId: string, switches: QuestSwitch[] | undefined, segs: Span[]): { categoryId: string; span: Span }[] {
  const marks = (switches ?? []).map(w => ({ at: t(w.at), categoryId: w.categoryId })).filter(m => !Number.isNaN(m.at)).sort((x, y) => x.at - y.at);
  const out: { categoryId: string; span: Span }[] = [];
  for (const [x, y] of segs) {
    if (!(y > x)) continue;
    let cat = baseCategoryId, from = x;
    for (const m of marks) { if (m.at <= x) cat = m.categoryId; else break; }
    for (const m of marks) {
      if (m.at <= x) continue; if (m.at >= y) break;
      if (m.at > from) out.push({ categoryId: cat, span: [from, m.at] });
      from = m.at; cat = m.categoryId;
    }
    if (y > from) out.push({ categoryId: cat, span: [from, y] });
  }
  return out;
}
/** Every study span of every finished session plus the running one, labelled by quest (unknown quest ids fall back to General). */
export function allQuestSpans(s: TimerState, nowMs: number): { categoryId: string; sessionId: string; span: Span }[] {
  const known = new Set(s.categories.map(c => c.id)); const fix = (id: string) => (known.has(id) ? id : OTHER_CATEGORY_ID);
  const out: { categoryId: string; sessionId: string; span: Span }[] = [];
  for (const x of s.sessions) for (const q of questSpans(x.categoryId, x.switches, x.segments.map(([a, b]) => [t(a), t(b)] as Span))) out.push({ categoryId: fix(q.categoryId), sessionId: x.id, span: q.span });
  if (s.active) for (const q of questSpans(s.active.categoryId, s.active.switches, studySegments(s.active, nowMs))) out.push({ categoryId: fix(q.categoryId), sessionId: s.active.id, span: q.span });
  return out;
}
/** Finished sessions that spent time on a quest (newest first), with the milliseconds spent on THAT quest only. */
export function questSessions(s: TimerState, questId: string): { id: string; startTime: string; ms: number; mode: TimerMode; notes: string; switched: boolean }[] {
  const known = new Set(s.categories.map(c => c.id)); const fix = (id: string) => (known.has(id) ? id : OTHER_CATEGORY_ID);
  const out: { id: string; startTime: string; ms: number; mode: TimerMode; notes: string; switched: boolean }[] = [];
  for (const x of s.sessions) {
    const ms = sumSpans(questSpans(x.categoryId, x.switches, x.segments.map(([a, b]) => [t(a), t(b)] as Span)).filter(q => fix(q.categoryId) === questId).map(q => q.span));
    if (ms > 0) out.push({ id: x.id, startTime: x.startTime, ms, mode: x.mode, notes: x.notes, switched: !!x.switches?.length });
  }
  return out.sort((a, b) => t(b.startTime) - t(a.startTime));
}
export interface QuestStat { id: string; todayMs: number; weekMs: number; allMs: number; sessions: number; streakDays: number }
/** Per-quest time (today / this week / all-time, local time), finished-session count and day streak, for EVERY quest incl. archived. */
export function questStats(s: TimerState, nowMs: number): QuestStat[] {
  const d0 = startOfDay(nowMs), w0 = startOfWeek(nowMs); const all = allQuestSpans(s, nowMs);
  return s.categories.map(c => {
    const mine = all.filter(q => q.categoryId === c.id); const spans = mine.map(q => q.span);
    const days = new Set(Object.keys(splitByLocalDay(spans)));
    let cursor = d0; if (!days.has(dayKey(cursor))) cursor = startOfDay(cursor - 1);
    let streakDays = 0; while (days.has(dayKey(cursor))) { streakDays++; cursor = startOfDay(cursor - 1); }
    return { id: c.id, todayMs: overlapMs(spans, d0, nowMs + 1), weekMs: overlapMs(spans, w0, nowMs + 1), allMs: sumSpans(spans), sessions: new Set(mine.filter(q => q.sessionId !== s.active?.id).map(q => q.sessionId)).size, streakDays };
  });
}

// ---------------------------------------------------------------- loading persisted data safely
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
/** Rebuild a valid TimerState from untrusted JSON (old save without a timer, hand-edited data, corruption). */
export function parseTimerState(raw: unknown): TimerState {
  const base = defaultTimerState();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  let categories: StudyCategory[] = Array.isArray(r.categories)
    ? r.categories.filter((c: any) => c && typeof c.id === 'string' && typeof c.name === 'string' && c.name.trim()).map((c: any) => ({ id: c.id, name: c.name, ...styleFields(c), ...(c.archived === true && c.id !== OTHER_CATEGORY_ID ? { archived: true } : {}) }))
    : base.categories;
  categories = categories.filter((c, i) => categories.findIndex(x => x.id === c.id) === i);
  if (!categories.some(c => c.id === OTHER_CATEGORY_ID)) categories.push({ id: OTHER_CATEGORY_ID, name: 'Other' });
  const known = (id: unknown) => (categories.some(c => c.id === id) ? (id as string) : OTHER_CATEGORY_ID);
  const parseSwitches = (v: unknown): QuestSwitch[] => (Array.isArray(v) ? v.filter((w: any) => w && isIso(w.at) && typeof w.categoryId === 'string').map((w: any) => ({ at: w.at as string, categoryId: known(w.categoryId) })) : []);

  const sessions: StudySession[] = [];
  for (const x of Array.isArray(r.sessions) ? r.sessions : []) {
    if (!x || typeof x.id !== 'string' || !isIso(x.startTime) || !isIso(x.endTime) || sessions.some(s => s.id === x.id)) continue;
    const segments = (Array.isArray(x.segments) ? x.segments : []).filter((p: any) => Array.isArray(p) && isIso(p[0]) && isIso(p[1]) && t(p[1]) >= t(p[0])) as [string, string][];
    sessions.push({
      id: x.id, categoryId: known(x.categoryId), startTime: x.startTime, endTime: x.endTime, status: 'completed', mode: (['stopwatch', 'pomodoro', 'custom'] as const).includes(x.mode) ? x.mode : 'stopwatch',
      activeDuration: Number.isFinite(x.activeDuration) && x.activeDuration >= 0 ? Math.floor(x.activeDuration) : Math.floor(segments.reduce((a, [p, q]) => a + (t(q) - t(p)), 0) / SEC),
      notes: cleanNotes(x.notes), xpAwarded: Number.isFinite(x.xpAwarded) && x.xpAwarded >= 0 ? x.xpAwarded : 0, segments,
      ...(parseSwitches(x.switches).length ? { switches: parseSwitches(x.switches) } : {}),
    });
  }

  let active: ActiveSession | null = null;
  const a = r.active;
  if (a && typeof a.id === 'string' && isIso(a.startedAt) && ['stopwatch', 'pomodoro', 'custom'].includes(a.mode) && !sessions.some(s => s.id === a.id)) {
    const events: TimerEvent[] = (Array.isArray(a.events) ? a.events : []).filter((e: any) => e && (e.type === 'pause' || e.type === 'resume') && isIso(e.at));
    active = { id: a.id, categoryId: known(a.categoryId), mode: a.mode, startedAt: a.startedAt, events, notes: cleanNotes(a.notes), ...(parseSwitches(a.switches).length ? { switches: parseSwitches(a.switches) } : {}) };
    if (a.mode === 'custom') active.targetMinutes = Number.isFinite(a.targetMinutes) && a.targetMinutes >= 1 ? Math.min(1440, Math.round(a.targetMinutes)) : 25;
    if (a.mode === 'pomodoro') active.pomodoro = validPomodoro(a.pomodoro) ?? { ...POMODORO_DEFAULT };
  }
  return { categories, active, sessions };
}

// ---------------------------------------------------------------- formatting
const pad = (n: number) => String(n).padStart(2, '0');
/** Clock text: "MM:SS" or "H:MM:SS". Use 'ceil' for countdowns so 00:00 means finished. */
export function formatClock(ms: number, round: 'floor' | 'ceil' = 'floor') {
  const s = Math.max(0, round === 'ceil' ? Math.ceil(ms / SEC) : Math.floor(ms / SEC));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}
/** Human text: "45s", "12m", "2h 05m". */
export function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / SEC));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}
