import { describe, it, expect } from 'vitest';
import { csvCell, toCsv, EXPORTS, exportCsv, exportJson, exportFilename } from './exports';
import { emptyAppData, NOW, TODAY, study, quest, act } from './fixtures';
import { addQuest } from './actions';

const parseCsv = (text: string): string[][] => {            // minimal RFC4180 reader for round-trip checks
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false; const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\r') { /* skip */ } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  return rows;
};
describe('csvCell: formula injection', () => {
  it.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tTAB', '\rCR', '=HYPERLINK("http://x","y")'])('neutralises %j', v => {
    const out = csvCell(v); expect(out.replace(/^"/, '').startsWith("'")).toBe(true);
  });
  it('leaves harmless text, numbers and booleans alone', () => {
    expect(csvCell('hello')).toBe('hello'); expect(csvCell('a-b')).toBe('a-b'); expect(csvCell(-5)).toBe('-5'); expect(csvCell(3.5)).toBe('3.5'); expect(csvCell(true)).toBe('true'); expect(csvCell(null)).toBe(''); expect(csvCell(NaN)).toBe('');
  });
  it('quotes commas, quotes and newlines and doubles inner quotes', () => {
    expect(csvCell('a,b')).toBe('"a,b"'); expect(csvCell('say "hi"')).toBe('"say ""hi"""'); expect(csvCell('l1\nl2')).toBe('"l1\nl2"');
    expect(csvCell('=a,b')).toBe(`"'=a,b"`);
  });
  it('toCsv writes a BOM, CRLF rows and a trailing newline', () => {
    const t = toCsv(['a', 'b'], [[1, 'x,y']]); expect(t.startsWith('﻿')).toBe(true); expect(t).toBe('﻿a,b\r\n1,"x,y"\r\n');
  });
});
describe('table exports', () => {
  const build = () => {
    let d = emptyAppData(); d = study(d, TODAY, 9, 0, 30); d = quest(d, TODAY, 'HARD', '=cmd|calc'); d = act(d, TODAY, 'exercise', 20);
    return addQuest(d, 'Plain, with comma', 'EASY', {}, new Date(NOW).toISOString());
  };
  it('every export has a header and rows of the same width', () => {
    const d = build();
    for (const e of EXPORTS) { const t = e.build(d, NOW); expect(t.header.length).toBeGreaterThan(2); for (const r of t.rows) expect(r.length).toBe(t.header.length); }
  });
  it('real data round-trips and hostile titles are neutralised in every cell', () => {
    const d = build(); const rows = parseCsv(exportCsv('quests', d, NOW)); expect(rows[0][1]).toBe('title');
    const titles = rows.slice(1).map(r => r[1]); expect(titles).toContain("'=cmd|calc"); expect(titles).toContain('Plain, with comma');
    for (const id of EXPORTS.map(e => e.id)) for (const row of parseCsv(exportCsv(id, d, NOW)).slice(1)) for (const cell of row) expect(/^[=+@\t\r]/.test(cell)).toBe(false);
  });
  it('sessions and daily exports carry the study minutes', () => {
    const d = build(); const s = parseCsv(exportCsv('sessions', d, NOW)); expect(s[1][4]).toBe('30');
    const day = parseCsv(exportCsv('daily', d, NOW)).find(r => r[0] === TODAY)!; expect(Number(day[1])).toBeGreaterThanOrEqual(30); expect(day[7]).toBe('true');
  });
  it('JSON export is an array of keyed rows; empty data gives empty arrays', () => {
    const d = build(); const j = JSON.parse(exportJson('xp', d, NOW)); expect(Array.isArray(j)).toBe(true); expect(j[0]).toHaveProperty('amount');
    for (const e of EXPORTS) expect(JSON.parse(exportJson(e.id, emptyAppData(), NOW))).toEqual([]);
  });
  it('file names are dated and typed', () => { expect(exportFilename('xp', 'csv', NOW)).toMatch(/^ascension-xp-\d{4}-\d{2}-\d{2}\.csv$/); });
});
