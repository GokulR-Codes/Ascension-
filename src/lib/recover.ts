// Best-effort salvage of damaged JSON (truncated writes, trailing garbage, a broken tail).
// It never modifies the input: it returns a NEW value built from the longest readable prefix.
import { parseAppData, countsOf, AppData, Counts } from './schema';

export interface Repair { value: unknown; keptChars: number; totalChars: number; exact: boolean }
const MAX_CANDIDATES = 60_000;

/** Parse `raw`; if it is damaged, cut it back to the last complete value and close the open brackets. */
export function repairJson(raw: string): Repair | null {
  const text = raw.replace(/^\uFEFF/, '').trim();
  if (!text) return null;
  try { return { value: JSON.parse(text), keptChars: text.length, totalChars: text.length, exact: true }; } catch { /* fall through */ }
  // One forward pass: remember (position, open-bracket stack) at every comma outside strings and every point where depth returns to 0.
  const cuts: { at: number; closers: string }[] = [];
  const stack: string[] = []; let inStr = false, esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if (ch === '}' || ch === ']') { if (stack.pop() !== ch) break; /* structure is broken here */ if (stack.length === 0) cuts.push({ at: i + 1, closers: '' }); }
    else if (ch === ',' && stack.length) cuts.push({ at: i, closers: [...stack].reverse().join('') });
    if (cuts.length > MAX_CANDIDATES) cuts.splice(0, cuts.length - MAX_CANDIDATES);
  }
  for (let k = cuts.length - 1; k >= 0; k--) {
    const { at, closers } = cuts[k];
    try { return { value: JSON.parse(text.slice(0, at) + closers), keptChars: at, totalChars: text.length, exact: false }; } catch { /* try an earlier cut */ }
  }
  return null;
}
export interface Salvage { data: AppData; warnings: string[]; counts: Counts; keptPct: number; exact: boolean }
/** Repair damaged text and interpret it as ASCENSION data. Returns null if nothing usable can be read. */
export function salvageAppData(raw: string): Salvage | null {
  const rep = repairJson(raw); if (!rep) return null;
  const r = parseAppData(rep.value);
  if (!r.data) return null;
  const c = countsOf(r.data);
  if (!rep.exact && c.quests + c.xpEntries + c.sessions + c.activities + c.completions === 0 && !r.data.timer.active) return null;
  const warnings = [...r.warnings];
  if (!rep.exact) warnings.unshift(`The data was damaged: only the first ${Math.round((rep.keptChars / rep.totalChars) * 100)}% could be read. Anything after that point is missing from the recovered copy.`);
  return { data: r.data, warnings, counts: c, keptPct: Math.round((rep.keptChars / rep.totalChars) * 100), exact: rep.exact };
}
