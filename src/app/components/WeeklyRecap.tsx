'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { buildDaily } from '@/lib/contrib';
import { dayKey } from '@/lib/dates';
import { formatDuration } from '@/lib/timer';
import { goalForDate } from '@/lib/settings';
import { weeklyDayLabel, weeklyRecap } from '@/lib/weeklyRecap';
import { useApp } from '../AppProvider';

export default function WeeklyRecap() {
  const { data } = useApp(); const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(t); }, []);
  const today = dayKey(now);
  const daily = useMemo(() => buildDaily(data, now), [data, now]);
  const recap = useMemo(() => weeklyRecap(daily, today), [daily, today]);
  const goal = goalForDate(data.settings, today) ?? data.settings.dailyGoalMinutes;
  const todayMs = recap.days.at(-1)?.studyMs ?? 0;
  const goalPct = goal > 0 ? Math.min(100, Math.round(todayMs / (goal * 60_000) * 100)) : 0;
  const max = Math.max(1, ...recap.days.map(d => d.studyMs));
  const comparison = recap.changePercent === null
    ? (recap.currentMs > 0 ? 'Your first recorded week — a rhythm is taking shape.' : 'A fresh week is ready when you are.')
    : recap.changePercent === 0 ? 'Steady with the previous seven days.'
      : `${Math.abs(recap.changePercent)}% ${recap.changePercent > 0 ? 'more' : 'less'} study than the previous seven days.`;
  const best = recap.bestDay ? `${weeklyDayLabel(recap.bestDay.date)} · ${formatDuration(recap.bestDay.studyMs)}` : 'No study recorded yet';
  const accessibleBars = recap.days.map(d => `${new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}: ${formatDuration(d.studyMs)}`).join('. ');
  return <section className="sect weekly-recap" aria-labelledby="weekly-recap-title">
    <div className="row between"><div><p className="onboarding-kicker">THE ARCHIVE · RECENT RHYTHM</p><h2 className="sect-title" id="weekly-recap-title">Your last 7 days</h2></div><Link className="more" href="/progress">Progress ↗</Link></div>
    <div className="weekly-recap-top"><div><strong className="weekly-total">{formatDuration(recap.currentMs)}</strong><span className="muted"> study in the last seven days</span></div><span className="pill">{recap.activeDays}/7 active days</span></div>
    <div className="weekly-chart" role="img" aria-label={`Daily study, last seven days: ${accessibleBars}`}>
      {recap.days.map(d => { const bar = d.studyMs ? Math.max(5, Math.round(d.studyMs / max * 100)) : 0; return <div className="weekly-day" key={d.date} aria-hidden="true"><div className="weekly-bar-track"><div className="weekly-bar-fill" style={{ height: `${bar}%` }} /></div><span>{weeklyDayLabel(d.date)}</span></div>; })}
    </div>
    <div className="weekly-recap-foot"><span><b>Compared with last week</b><span className="muted">{comparison}</span></span><span><b>Strongest day</b><span className="muted">{best}</span></span></div>
    <div className="weekly-goal"><div className="row between"><span>Today’s goal</span><span>{formatDuration(todayMs)} / {formatDuration(goal * 60_000)}</span></div><div className="weekly-goal-track" role="progressbar" aria-label="Today's study goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={goalPct}><div style={{ width: `${goalPct}%` }} /></div></div>
  </section>;
}
