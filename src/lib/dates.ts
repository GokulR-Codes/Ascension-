// Local-calendar date helpers. A "day key" is a local date string YYYY-MM-DD. All day math is done with
// `new Date(y, m, d + n)` (never by adding 24h), so it stays correct across daylight-saving changes.
export const pad2 = (n: number) => String(n).padStart(2, '0');
export const dayKey = (v: number | Date): string => { const d = typeof v === 'number' ? new Date(v) : v; return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const isDayKey = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = parseDayKey(s); return dayKey(d) === s;
};
/** Local midnight of a day key. */
export const parseDayKey = (k: string): Date => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (k: string, n: number): string => { const d = parseDayKey(k); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
/** Whole calendar days from a to b (b - a). */
export const diffDays = (a: string, b: string): number => { const x = parseDayKey(a), y = parseDayKey(b); return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 86400000); };
/** 0 = Sunday ... 6 = Saturday. */
export const weekdayOf = (k: string): number => parseDayKey(k).getDay();
/** Monday of the week containing the day key. */
export const weekStart = (k: string): string => addDays(k, -((weekdayOf(k) + 6) % 7));
export const daysInMonth = (y: number, m1: number) => new Date(y, m1, 0).getDate();
export const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
export const MIN_MS = 60_000;
