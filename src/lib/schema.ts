// ASCENSION data model v2, plus defensive parsing and the backup file format.
//
// parseAppData() turns ANY value into a valid AppData or a list of fatal `errors` (then `data` is null).
// - Wrong shape of a whole section (e.g. `state.quests` is not a list)  -> fatal error, nothing is repaired.
// - A single bad record inside a list                                     -> that record is skipped and COUNTED in `warnings`/`dropped`.
// Callers must never save over stored data when `errors` is non-empty, and must keep the raw input when `dropped > 0`.
import { QUEST_XP, PRIORITIES, Difficulty, Priority, Quest, XpTx, QuestCompletion, Recurrence, GameState } from './engine';
import { TimerState, parseTimerState, defaultTimerState } from './timer';
import { Settings, parseSettings, defaultSettings, NoticeKind, NOTICE_KINDS } from './settings';
import { Activity } from './activities';
import { isDayKey, isIso, dayKey } from './dates';
import { checksum } from './hash';

export const SCHEMA_VERSION = 2;
export interface UnlockedAchievement { id: string; unlockedAt: string }
export interface Notice { id: string; at: string; kind: NoticeKind; text: string; read: boolean }
export interface AppMeta { createdAt: string; lastBackupAt: string | null; lastBackupChecksum: string | null; migratedFrom: 'v1' | null }
export type AppState = GameState & { completions: QuestCompletion[] };
export interface AppData {
  schemaVersion: 2; name: string; avatar: string | null;
  state: AppState; timer: TimerState; activities: Activity[];
  achievements: UnlockedAchievement[]; notices: Notice[]; settings: Settings; meta: AppMeta;
}
export const emptyAppData = (now: string = new Date().toISOString()): AppData => ({
  schemaVersion: 2, name: 'Hunter', avatar: null, state: { quests: [], xpLog: [], completions: [] }, timer: defaultTimerState(), activities: [],
  achievements: [], notices: [], settings: defaultSettings(), meta: { createdAt: now, lastBackupAt: null, lastBackupChecksum: null, migratedFrom: null },
});

export interface ParseResult { data: AppData | null; errors: string[]; warnings: string[]; dropped: number; fromVersion: number | null }
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const DIFFS = Object.keys(QUEST_XP) as Difficulty[];

function parseRecurrence(r: unknown): Recurrence | undefined {
  if (!isObj(r) || !['daily', 'weekly', 'monthly'].includes(r.freq)) return undefined;
  const interval = Number.isFinite(r.interval) ? Math.min(365, Math.max(1, Math.floor(r.interval))) : 1;
  const out: Recurrence = { freq: r.freq, interval };
  if (r.freq === 'weekly' && Array.isArray(r.weekdays)) { const w = [...new Set(r.weekdays.filter((x: any) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() as number[]; if (w.length) out.weekdays = w; }
  return out;
}

/** Collect valid records; bad ones are counted by reason instead of being silently lost. */
function collect<T>(label: string, input: unknown, each: (x: any) => T | string, warnings: string[], errors: string[]): { out: T[]; dropped: number } {
  if (input === undefined || input === null) return { out: [], dropped: 0 };
  if (!Array.isArray(input)) { errors.push(`${label} must be a list`); return { out: [], dropped: 0 }; }
  const out: T[] = [], reasons: Record<string, number> = {};
  for (const x of input) { const r = each(x); if (typeof r === 'string') { reasons[r] = (reasons[r] ?? 0) + 1; } else out.push(r as T); }
  const dropped = Object.values(reasons).reduce((a, b) => a + b, 0);
  for (const [why, n] of Object.entries(reasons)) warnings.push(`${n} ${label} record${n > 1 ? 's' : ''} skipped: ${why}`);
  return { out, dropped };
}
const uniqueById = <T extends { id: string }>(xs: T[]) => { const seen = new Set<string>(); return xs.filter(x => (seen.has(x.id) ? false : (seen.add(x.id), true))); };

export function parseAppData(raw: unknown): ParseResult {
  const errors: string[] = [], warnings: string[] = [];
  const fail = (): ParseResult => ({ data: null, errors, warnings, dropped: 0, fromVersion: null });
  if (!isObj(raw)) { errors.push('Data is not an object'); return fail(); }
  const ver = raw.schemaVersion === undefined ? 1 : raw.schemaVersion;
  if (!Number.isInteger(ver) || ver < 1) { errors.push('schemaVersion is invalid'); return fail(); }
  if (ver > SCHEMA_VERSION) { errors.push(`This data was saved by a newer version of ASCENSION (schema ${ver}); this build understands up to ${SCHEMA_VERSION}`); return fail(); }
  for (const k of ['state', 'timer', 'settings', 'meta'] as const) if (raw[k] !== undefined && raw[k] !== null && !isObj(raw[k])) errors.push(`${k} must be an object`);
  if (raw.state && !isObj(raw.state)) return fail();
  const st = isObj(raw.state) ? raw.state : {};
  let dropped = 0;

  const q = collect<Quest>('quest', st.quests, (x): Quest | string => {
    if (!isObj(x) || typeof x.id !== 'string' || !x.id) return 'missing id';
    const title = str(x.title).trim(); if (!title) return 'missing title';
    const difficulty: Difficulty = DIFFS.includes(x.difficulty) ? x.difficulty : 'NORMAL';
    const o: Quest = { id: x.id, title, difficulty, xpReward: Number.isFinite(x.xpReward) && x.xpReward >= 0 ? x.xpReward : QUEST_XP[difficulty], status: x.status === 'done' ? 'done' : 'open', createdAt: isIso(x.createdAt) ? x.createdAt : new Date(0).toISOString(), priority: (PRIORITIES as string[]).includes(x.priority) ? (x.priority as Priority) : 'MEDIUM' };
    if (isIso(x.completedAt)) o.completedAt = x.completedAt;
    if (isDayKey(x.deadline)) o.deadline = x.deadline;
    const rec = parseRecurrence(x.recurrence); if (rec) o.recurrence = rec;
    if (typeof x.notes === 'string' && x.notes.trim()) o.notes = x.notes.slice(0, 1000);
    if (isIso(x.updatedAt)) o.updatedAt = x.updatedAt;
    return o;
  }, warnings, errors);
  const x = collect<XpTx>('XP entry', st.xpLog, (t): XpTx | string => {
    if (!isObj(t) || typeof t.id !== 'string' || !t.id) return 'missing id';
    if (!Number.isFinite(t.amount) || t.amount <= 0) return 'amount is not a positive number';
    if (!isIso(t.timestamp)) return 'bad timestamp';
    return { id: t.id, amount: t.amount, reason: str(t.reason), sourceType: str(t.sourceType, 'unknown'), sourceId: str(t.sourceId, t.id), timestamp: t.timestamp };
  }, warnings, errors);
  const c = collect<QuestCompletion>('quest completion', st.completions, (t): QuestCompletion | string => {
    if (!isObj(t) || typeof t.id !== 'string' || !t.id) return 'missing id';
    if (!isIso(t.at)) return 'bad timestamp';
    const o: QuestCompletion = { id: t.id, questId: str(t.questId), title: str(t.title, 'Quest'), difficulty: DIFFS.includes(t.difficulty) ? t.difficulty : 'NORMAL', xp: Number.isFinite(t.xp) && t.xp >= 0 ? t.xp : 0, date: isDayKey(t.date) ? t.date : dayKey(Date.parse(t.at)), at: t.at };
    if (isDayKey(t.due)) o.due = t.due;
    return o;
  }, warnings, errors);
  const a = collect<Activity>('activity', raw.activities, (t): Activity | string => {
    if (!isObj(t) || typeof t.id !== 'string' || !t.id) return 'missing id';
    if (typeof t.kind !== 'string' || !t.kind) return 'missing kind';
    if (!Number.isFinite(t.value) || t.value < 0) return 'bad value';
    const createdAt = isIso(t.createdAt) ? t.createdAt : new Date(0).toISOString();
    return { id: t.id, kind: t.kind, title: str(t.title, t.kind), value: t.value, date: isDayKey(t.date) ? t.date : dayKey(Date.parse(createdAt)), createdAt, xp: Number.isFinite(t.xp) && t.xp >= 0 ? t.xp : 0, notes: str(t.notes).slice(0, 1000) };
  }, warnings, errors);
  const ac = collect<UnlockedAchievement>('achievement', raw.achievements, (t): UnlockedAchievement | string => (!isObj(t) || typeof t.id !== 'string' || !isIso(t.unlockedAt) ? 'malformed' : { id: t.id, unlockedAt: t.unlockedAt }), warnings, errors);
  const n = collect<Notice>('notification', raw.notices, (t): Notice | string => (!isObj(t) || typeof t.id !== 'string' || !isIso(t.at) ? 'malformed' : { id: t.id, at: t.at, kind: NOTICE_KINDS.includes(t.kind) ? t.kind : 'system', text: str(t.text), read: t.read === true }), warnings, errors);
  if (errors.length) return fail();
  dropped = q.dropped + x.dropped + c.dropped + a.dropped + ac.dropped + n.dropped;

  // Timer: parseTimerState silently rebuilds; compare record counts so nothing disappears unnoticed.
  const rt = isObj(raw.timer) ? raw.timer : {};
  const timer = parseTimerState(rt);
  const rawSessions = Array.isArray(rt.sessions) ? rt.sessions.length : 0;
  if (timer.sessions.length < rawSessions) { const k = rawSessions - timer.sessions.length; warnings.push(`${k} study session record${k > 1 ? 's' : ''} skipped: malformed or duplicated`); dropped += k; }
  if (isObj(rt.active) && !timer.active) { warnings.push('The active study session was malformed and could not be restored'); dropped += 1; }

  const quests = uniqueById(q.out), xpLog = uniqueById(x.out);
  let completions = uniqueById(c.out);
  // v1 -> v2: build the completion log from quests that were already done, so history is not lost to the contribution graph.
  if (ver < 2 && st.completions === undefined) {
    completions = quests.filter(z => z.status === 'done' && z.completedAt).map(z => ({
      id: `legacy-${z.id}`, questId: z.id, title: z.title, difficulty: z.difficulty,
      xp: xpLog.find(t => t.sourceType === 'quest' && t.sourceId === z.id)?.amount ?? z.xpReward, date: dayKey(Date.parse(z.completedAt as string)), at: z.completedAt as string,
    }));
  }
  const m = isObj(raw.meta) ? raw.meta : {};
  const settings = parseSettings(raw.settings);
  const data: AppData = {
    schemaVersion: 2, name: str(raw.name, 'Hunter').trim().slice(0, 40) || 'Hunter',
    avatar: typeof raw.avatar === 'string' && raw.avatar.startsWith('data:image/') ? raw.avatar : null,
    state: { quests, xpLog, completions }, timer, activities: uniqueById(a.out), achievements: uniqueById(ac.out), notices: uniqueById(n.out),
    settings,
    meta: { createdAt: isIso(m.createdAt) ? m.createdAt : new Date().toISOString(), lastBackupAt: isIso(m.lastBackupAt) ? m.lastBackupAt : null, lastBackupChecksum: typeof m.lastBackupChecksum === 'string' ? m.lastBackupChecksum : null, migratedFrom: ver < 2 ? 'v1' : m.migratedFrom === 'v1' ? 'v1' : null },
  };
  // Saves predating the onboarding flag are treated as returning profiles when they contain user-chosen identity or real activity.
  if (typeof (isObj(raw.settings) ? raw.settings.onboardingComplete : undefined) !== 'boolean' &&
      (data.name !== 'Hunter' || !!data.avatar || settings.tourDone || data.timer.sessions.length > 0 || !!data.timer.active || data.state.xpLog.length > 0 || data.state.quests.length > 0 || data.activities.length > 0 || data.state.completions.length > 0)) {
    data.settings = { ...settings, onboardingComplete: true };
  }
  if (typeof raw.avatar === 'string' && !data.avatar) { warnings.push('Portrait was not a valid image and was cleared'); }
  return { data, errors, warnings, dropped, fromVersion: ver };
}

export interface Counts { quests: number; completions: number; xpEntries: number; totalXp: number; sessions: number; studyHours: number; activities: number; achievements: number; activeSession: boolean; avatar: boolean }
export function countsOf(d: AppData): Counts {
  const secs = d.timer.sessions.reduce((s, x) => s + x.activeDuration, 0);
  return { quests: d.state.quests.length, completions: d.state.completions.length, xpEntries: d.state.xpLog.length, totalXp: d.state.xpLog.reduce((s, t) => s + t.amount, 0), sessions: d.timer.sessions.length, studyHours: Math.round((secs / 3600) * 10) / 10, activities: d.activities.length, achievements: d.achievements.length, activeSession: !!d.timer.active, avatar: !!d.avatar };
}

// ------------------------------------------------------------------ backup file
export interface BackupFile { format: 'ascension-backup'; formatVersion: 1; app: 'ascension'; schemaVersion: number; exportedAt: string; counts: Counts; checksum: string; data: AppData }
export const MAX_BACKUP_BYTES = 60 * 1024 * 1024;
export async function buildBackup(data: AppData, now: Date = new Date()): Promise<{ text: string; file: BackupFile; filename: string }> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const file: BackupFile = { format: 'ascension-backup', formatVersion: 1, app: 'ascension', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), counts: countsOf(data), checksum: await checksum(JSON.stringify(data)), data };
  return { text: JSON.stringify(file, null, 1), file, filename: `ascension-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json` };
}
export interface VerifyResult { ok: boolean; errors: string[]; warnings: string[]; data: AppData | null; counts: Counts | null; checksumOk: boolean | null; kind: 'backup' | 'raw-save' | 'unknown'; exportedAt: string | null; dropped: number }
/** Validate backup text. Accepts an ASCENSION backup file or a raw save (the old `ascension:v1` value). Never throws. */
export async function verifyBackup(text: string): Promise<VerifyResult> {
  const bad = (errors: string[], kind: VerifyResult['kind'] = 'unknown'): VerifyResult => ({ ok: false, errors, warnings: [], data: null, counts: null, checksumOk: null, kind, exportedAt: null, dropped: 0 });
  if (typeof text !== 'string' || !text.trim()) return bad(['The file is empty']);
  if (text.length > MAX_BACKUP_BYTES) return bad(['The file is too large to be an ASCENSION backup']);
  let json: any; try { json = JSON.parse(text); } catch (e) { return bad([`Not valid JSON: ${(e as Error).message}`]); }
  if (!isObj(json)) return bad(['The file does not contain an ASCENSION backup']);
  let payload: unknown = json, checksumOk: boolean | null = null, kind: VerifyResult['kind'] = 'raw-save', exportedAt: string | null = null;
  if (json.format === 'ascension-backup') {
    kind = 'backup';
    if (json.formatVersion !== 1) return bad([`Unsupported backup format version ${json.formatVersion}`], kind);
    if (!isObj(json.data)) return bad(['The backup has no data section'], kind);
    payload = json.data; exportedAt = isIso(json.exportedAt) ? json.exportedAt : null;
    checksumOk = typeof json.checksum === 'string' ? (await checksum(JSON.stringify(json.data))) === json.checksum : false;
  } else if (!('state' in json) && !('timer' in json)) return bad(['The file does not look like an ASCENSION backup or save']);
  const r = parseAppData(payload);
  const errors = [...r.errors]; if (checksumOk === false) errors.push('Checksum mismatch: the file was modified or damaged after it was exported');
  return { ok: errors.length === 0 && !!r.data, errors, warnings: r.warnings, data: r.data, counts: r.data ? countsOf(r.data) : null, checksumOk, kind, exportedAt, dropped: r.dropped };
}
