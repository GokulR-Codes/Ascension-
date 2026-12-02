// Notification inbox helpers over `data.notices` (written by settle()). Pure: every function returns the SAME object when nothing changes.
import type { AppData, Notice } from './schema';
import type { NoticeKind } from './settings';
import { dayKey } from './dates';

export const unreadCount = (notices: Notice[]): number => notices.reduce((n, x) => n + (x.read ? 0 : 1), 0);
export const newestFirst = (notices: Notice[]): Notice[] => [...notices].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || (a.id < b.id ? 1 : -1));
export const filterNotices = (notices: Notice[], kind: NoticeKind | 'all', unreadOnly: boolean): Notice[] => notices.filter(n => (kind === 'all' || n.kind === kind) && (!unreadOnly || !n.read));

/** Mark the given ids (or everything with 'all') as read/unread. */
export function setRead(d: AppData, ids: string[] | 'all', read: boolean): AppData {
  const want = ids === 'all' ? null : new Set(ids); let changed = false;
  const notices = d.notices.map(n => { if ((!want || want.has(n.id)) && n.read !== read) { changed = true; return { ...n, read }; } return n; });
  return changed ? { ...d, notices } : d;
}
export function deleteNotices(d: AppData, ids: string[]): AppData {
  const del = new Set(ids); const notices = d.notices.filter(n => !del.has(n.id)); return notices.length === d.notices.length ? d : { ...d, notices };
}
export const clearRead = (d: AppData): AppData => { const notices = d.notices.filter(n => !n.read); return notices.length === d.notices.length ? d : { ...d, notices }; };

export interface NoticeGroup { day: string; items: Notice[] }
/** Newest day first; local day keys. */
export function groupByDay(notices: Notice[]): NoticeGroup[] {
  const out: NoticeGroup[] = [];
  for (const n of newestFirst(notices)) { const day = dayKey(Date.parse(n.at)); const g = out[out.length - 1]; if (g && g.day === day) g.items.push(n); else out.push({ day, items: [n] }); }
  return out;
}
export const badgeText = (n: number): string => (n <= 0 ? '' : n > 99 ? '99+' : String(n));
