// Table exports (CSV and JSON). The full-fidelity backup stays in schema.ts (buildBackup); these are for spreadsheets and analysis.
// CSV safety: a cell that starts with = + - @ (or tab / CR) is executed as a formula by Excel, Sheets and LibreOffice. User text such as quest
// titles and notes can start with those characters, so every text cell is neutralised with a leading apostrophe (OWASP "CSV injection").
import type { AppData } from './schema';
import { ACHIEVEMENTS } from './achievements';
import { buildDaily } from './contrib';
import { kindOf } from './activities';
import { describeRecurrence } from './engine';

const FORMULA_START = /^[=+\-@\t\r]/;
/** Escape one cell. Numbers and booleans are written as-is; text is formula-neutralised, then quoted when needed (RFC 4180). */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  let s = String(v);
  if (FORMULA_START.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const toCsv = (header: string[], rows: unknown[][]): string => '﻿' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

export interface Table { header: string[]; rows: unknown[][] }
const r2 = (n: number) => Math.round(n * 100) / 100;
export type ExportId = 'sessions' | 'xp' | 'quests' | 'activities' | 'daily' | 'achievements' | 'notices';
export interface ExportDef { id: ExportId; label: string; build: (d: AppData, nowMs: number) => Table }
export const EXPORTS: ExportDef[] = [
  { id: 'sessions', label: 'Study sessions', build: d => ({ header: ['id', 'category', 'start', 'end', 'active_minutes', 'mode', 'xp', 'notes'],
    rows: d.timer.sessions.map(s => [s.id, d.timer.categories.find(c => c.id === s.categoryId)?.name ?? s.categoryId, s.startTime, s.endTime, r2(s.activeDuration / 60), s.mode, s.xpAwarded, s.notes]) }) },
  { id: 'xp', label: 'XP history', build: d => ({ header: ['id', 'timestamp', 'amount', 'reason', 'source_type', 'source_id'], rows: d.state.xpLog.map(t => [t.id, t.timestamp, t.amount, t.reason, t.sourceType, t.sourceId]) }) },
  { id: 'quests', label: 'Quests', build: d => ({ header: ['id', 'title', 'difficulty', 'xp', 'status', 'priority', 'deadline', 'repeats', 'created', 'completed', 'notes'],
    rows: d.state.quests.map(q => [q.id, q.title, q.difficulty, q.xpReward, q.status, q.priority ?? '', q.deadline ?? '', q.recurrence ? describeRecurrence(q.recurrence) : '', q.createdAt, q.completedAt ?? '', q.notes ?? '']) }) },
  { id: 'activities', label: 'Activities', build: d => ({ header: ['id', 'date', 'kind', 'value', 'unit', 'title', 'xp', 'notes'], rows: d.activities.map(a => [a.id, a.date, kindOf(a.kind).name, a.value, kindOf(a.kind).unit, a.title, a.xp, a.notes]) }) },
  { id: 'daily', label: 'Daily contributions', build: (d, now) => ({ header: ['date', 'study_minutes', 'sessions', 'activities', 'quests', 'xp', 'score', 'active', 'intensity'],
    rows: Object.values(buildDaily(d, now)).sort((a, b) => a.date.localeCompare(b.date)).map(r => [r.date, r2(r.studyMs / 60000), r.sessions, r.activities, r.quests, r.xp, r2(r.score), r.active, r.level]) }) },
  { id: 'achievements', label: 'Achievements', build: d => ({ header: ['id', 'name', 'tier', 'unlocked_at'], rows: d.achievements.map(u => { const a = ACHIEVEMENTS.find(x => x.id === u.id); return [u.id, a?.name ?? u.id, a?.tier ?? '', u.unlockedAt]; }) }) },
  { id: 'notices', label: 'Inbox', build: d => ({ header: ['id', 'at', 'kind', 'text', 'read'], rows: d.notices.map(n => [n.id, n.at, n.kind, n.text, n.read]) }) },
];
export const exportDef = (id: ExportId): ExportDef => EXPORTS.find(e => e.id === id)!;
export const exportCsv = (id: ExportId, d: AppData, nowMs: number): string => { const t = exportDef(id).build(d, nowMs); return toCsv(t.header, t.rows); };
/** JSON rows keyed by column name (plain values; no formula risk in JSON). */
export const exportJson = (id: ExportId, d: AppData, nowMs: number): string => {
  const t = exportDef(id).build(d, nowMs);
  return JSON.stringify(t.rows.map(r => Object.fromEntries(t.header.map((h, i) => [h, r[i]]))), null, 2);
};
export const exportFilename = (id: ExportId, ext: 'csv' | 'json', nowMs: number) => `ascension-${id}-${new Date(nowMs).toISOString().slice(0, 10)}.${ext}`;
