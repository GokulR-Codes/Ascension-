'use client';
import { useMemo, useState } from 'react';
import { buildAnalytics, RANGES, RangeDays } from '@/lib/analytics';
import { parseDayKey } from '@/lib/dates';
import { formatDuration } from '@/lib/timer';
import { useApp } from '../AppProvider';
import BarCard from '../components/BarCard';

const fmtDay = (k: string) => parseDayKey(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const dur = (min: number) => formatDuration(Math.round(min * 60_000));
export default function AnalyticsPanel() {
  const { data } = useApp(); const [range, setRange] = useState<RangeDays>(30);
  const now = Date.now();
  const a = useMemo(() => buildAnalytics(data, now, range), [data, range]);      // eslint-disable-line react-hooks/exhaustive-deps
  const s = a.summary; const none = s.minutes === 0 && s.xp === 0 && s.activeDays === 0;
  return (
    <>
      <section className="card" aria-label="Analytics">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Analytics</h2>
          <div className="seg" role="radiogroup" aria-label="Time range">
            {RANGES.map(r => <button key={r} role="radio" aria-checked={range === r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>{r} days</button>)}
          </div>
        </div>
        <p className="muted">{fmtDay(a.from)} to {fmtDay(a.today)}. Numbers come from your sessions, activities and quests, the same records as the contribution graph.</p>
        {none && <p className="muted" data-empty="analytics">Nothing recorded in this range yet. Finish a study session or complete a quest and the charts fill in.</p>}
        <div className="stats">
          <div className="stat"><div className="muted">Study time</div><div className="v" data-an="study">{dur(s.minutes)}</div>
            <div className="muted" data-an="delta">{s.deltaPct === null ? 'no earlier period to compare' : `${s.deltaPct >= 0 ? '+' : ''}${s.deltaPct}% vs previous ${range} days`}</div></div>
          <div className="stat"><div className="muted">Active days</div><div className="v" data-an="active">{s.activeDays} / {range}</div></div>
          <div className="stat"><div className="muted">Avg per active day</div><div className="v" data-an="avg">{dur(s.avgMinutesPerActiveDay)}</div></div>
          <div className="stat"><div className="muted">Best day</div><div className="v" data-an="best">{s.bestDay ? dur(s.bestDay.minutes) : 'none'}</div>{s.bestDay && <div className="muted">{fmtDay(s.bestDay.date)}</div>}</div>
          <div className="stat"><div className="muted">Sessions</div><div className="v" data-an="sessions">{s.sessions}</div></div>
          <div className="stat"><div className="muted">XP earned</div><div className="v" data-an="xp">{s.xp}</div></div>
        </div>
      </section>
      <section className="charts" aria-label="Charts">
        <BarCard title="Study minutes per day" unit="min" data={a.points.map(p => ({ label: fmtDay(p.date), value: p.minutes }))} />
        <BarCard title="Study minutes per week" unit="min" hint="Weeks start Monday; the last bar is this week so far" data={a.weeks.map(w => ({ label: fmtDay(w.weekStart), value: w.minutes }))} />
        <BarCard title="Average study by weekday" unit="min" hint="Empty days count as zero" data={a.weekdays.map(w => ({ label: w.day, value: w.minutes }))} />
        <BarCard title="Where the time went" unit="min" horizontal data={a.categories.map(c => ({ label: c.name, value: c.value }))} empty="No timer sessions in this range." />
        <BarCard title="Where the XP came from" unit="XP" horizontal data={a.sources.map(c => ({ label: c.name, value: c.value }))} empty="No XP earned in this range." />
      </section>
    </>
  );
}
