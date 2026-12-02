'use client';
import { useMemo, useState } from 'react';
import { buildDaily, buildHeatmap, computeStreaks, dayDetails } from '@/lib/contrib';
import { dayKey, parseDayKey } from '@/lib/dates';
import { formatDuration, questName } from '@/lib/timer';
import { kindOf } from '@/lib/activities';
import { goalForDate } from '@/lib/settings';
import { useApp } from '../AppProvider';
import Heatmap, { cellLabel } from './Heatmap';
import ProgressTabs from './ProgressTabs';
import PageHead from '../components/PageHead';

export default function ProgressPage() {
  const { data } = useApp();
  const now = Date.now(); const today = dayKey(now);
  const [sel, setSel] = useState(today);
  const daily = useMemo(() => buildDaily(data, now), [data]);          // eslint-disable-line react-hooks/exhaustive-deps
  const heat = useMemo(() => buildHeatmap(daily, today, 365, date => goalForDate(data.settings, date)), [daily, today, data.settings]);
  const st = computeStreaks(daily, today);
  const det = dayDetails(data, sel, now);
  const catName = (id: string) => questName(data.timer.categories.find(c => c.id === id));
  const cell = heat.weeks.flat().find(c => c.date === sel);
  const empty = heat.activeDays === 0;
  return (
    <>
      <PageHead kicker="Hunter record" title="Progress">Your consistency over time. A day counts with 5+ minutes of study, any logged activity, or a finished quest.</PageHead>
      <ProgressTabs />
      <section className="card" aria-label="Streaks">
        <h2>Consistency</h2>
        <div className="stats">
          <div className="stat"><div className="muted">Current streak</div><div className="v" data-stat="current">{st.current} {st.current === 1 ? 'day' : 'days'}</div>{st.atRisk && <div className="muted">Study or log something today to keep it.</div>}</div>
          <div className="stat"><div className="muted">Longest streak</div><div className="v" data-stat="longest">{st.longest} {st.longest === 1 ? 'day' : 'days'}</div></div>
          <div className="stat"><div className="muted">Active days (365)</div><div className="v" data-stat="active">{heat.activeDays}</div></div>
          <div className="stat"><div className="muted">Study time (365)</div><div className="v" data-stat="study">{formatDuration(heat.studyMs)}</div></div>
          <div className="stat"><div className="muted">Activities</div><div className="v">{heat.activities}</div></div>
          <div className="stat"><div className="muted">Missions done</div><div className="v">{heat.quests}</div></div>
        </div>
      </section>
      <section className="card" aria-label="Contribution graph" data-guide="daily-progression">
        <h2>Contributions, last 365 days</h2>
        {empty && <p className="muted">Nothing recorded yet. Finish a study session, log an activity or complete a quest and it lights up here.</p>}
        <Heatmap heat={heat} selected={sel} onSelect={setSel} />
        <div className="goal-legend" aria-label="Daily goal legend"><span><i className="goal-swatch goal-green"/>Goal met (100%+)</span><span><i className="goal-swatch goal-yellow"/>More than 50%</span><span><i className="goal-swatch goal-grey"/>Up to 50%</span><span><i className="goal-swatch goal-red"/>No study on past day</span><span><i className="goal-swatch goal-neutral"/>Today / unavailable</span></div>
        <p className="muted" style={{ marginBottom: 0 }}>Colors use the goal saved for each date. Legacy dates with study but no recorded goal remain neutral; zero-study past days are red. Other activity and Quest history is still available in the day details.</p>
      </section>
      <section className="card" aria-label="Day details" aria-live="polite">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }} data-day={sel}>{parseDayKey(sel).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}{sel === today ? ' (today)' : ''}</h2>
          {sel !== today && <button className="ghost" onClick={() => setSel(today)}>Back to today</button>}
        </div>
        <p className="muted">{cell ? cellLabel(cell) : ''} · {det.summary.xp} XP earned</p>
        {det.sessions.length === 0 && det.activities.length === 0 && det.quests.length === 0 && <p className="muted">No records on this day.</p>}
        {det.sessions.map(s => <div className="quest" key={s.key}><div><div className="t">{catName(s.categoryId)} · {formatDuration(s.ms)}{s.live ? ' (running now)' : ''}</div><span className="muted">{s.switched ? 'session started ' : 'started '}{new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{s.notes ? ` · ${s.notes}` : ''}</span></div><span className="pill">Study</span></div>)}
        {det.activities.map(a => <div className="quest" key={a.id}><div><div className="t">{a.title}</div><span className="muted">{kindOf(a.kind).name} · {a.value} {kindOf(a.kind).unit === 'minutes' ? 'min' : 'items'}</span></div><span className="xp">+{a.xp} XP</span></div>)}
        {det.quests.map(q => <div className="quest" key={q.id}><div><div className="t">{q.title}</div><span className="muted">{q.difficulty}{q.due ? ` · due ${q.due}` : ''}</span></div><span className="xp">+{q.xp} XP</span></div>)}
      </section>
    </>
  );
}
