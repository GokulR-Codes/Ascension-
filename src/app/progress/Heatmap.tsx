'use client';
// GitHub-style contribution graph. Every cell is a real, focusable button (arrow keys move between days); click or Enter selects the day.
import { useEffect, useRef } from 'react';
import { Heatmap as H, HeatCell } from '@/lib/contrib';
import { addDays, parseDayKey } from '@/lib/dates';
import { formatDuration } from '@/lib/timer';

export const cellLabel = (c: HeatCell) => {
  const parts: string[] = [];
  if (c.studyMs >= 60_000) parts.push(`${formatDuration(c.studyMs)} study`); if (c.activities) parts.push(`${c.activities} ${c.activities === 1 ? 'activity' : 'activities'}`); if (c.quests) parts.push(`${c.quests} ${c.quests === 1 ? 'quest' : 'quests'}`);
  const goal = c.goalMinutes === null ? 'daily goal not recorded' : `daily goal ${c.goalMinutes} minutes, ${Math.round(c.goalPercent ?? 0)}% complete`;
  return `${parseDayKey(c.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}: ${parts.length ? parts.join(', ') : 'no study'}; ${goal}`;
};
export default function Heatmap({ heat, selected, onSelect }: { heat: H; selected: string; onSelect: (d: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => { if (wrap.current) wrap.current.scrollLeft = wrap.current.scrollWidth; }, [heat.to]);   // start at "today" on narrow screens
  const move = (e: React.KeyboardEvent, c: HeatCell) => {
    const delta = e.key === 'ArrowRight' ? 7 : e.key === 'ArrowLeft' ? -7 : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!delta) return;
    e.preventDefault(); const t = addDays(c.date, delta); const el = wrap.current?.querySelector<HTMLButtonElement>(`[data-date="${t}"]`); if (el) { el.focus(); onSelect(t); }
  };
  return (
    <div className="heatwrap" ref={wrap}>
      <div className="heatgrid" style={{ ['--cols' as string]: heat.weeks.length }}>
        <div className="heatmonths" aria-hidden="true">{heat.months.map(m => <span key={m.col} style={{ gridColumn: m.col + 1 }}>{m.label}</span>)}</div>
        <div className="heatdays" aria-hidden="true"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span /></div>
        <div className="heat" role="grid" aria-label="Contribution graph, last 365 days">
          {heat.weeks.map((w, i) => (
            <div className="heatcol" role="row" key={i}>
              {w.map(c => c.inRange ? (
                <button key={c.date} role="gridcell" className={`cell l${c.level} goal-${c.goalBand}${selected === c.date ? ' sel' : ''}`} data-date={c.date} data-level={c.level} data-goal-band={c.goalBand} aria-label={cellLabel(c)} aria-pressed={selected === c.date}
                  tabIndex={selected === c.date ? 0 : -1} title={cellLabel(c)} onClick={() => onSelect(c.date)} onKeyDown={e => move(e, c)} />
              ) : <span key={c.date} className="cell off" aria-hidden="true" />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
