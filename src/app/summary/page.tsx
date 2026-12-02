'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildSummary, newlyUnlockedSummaryInsights, summaryDuration, summaryNarration } from '@/lib/summary';
import { levelInfo, totalXP } from '@/lib/engine';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { useApp } from '../AppProvider';
import PageHead from '../components/PageHead';
import CaptionWindow from '../components/CaptionWindow';
import { useVoice } from '../audio/useVoice';

const dateLabel = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const bandName = { green: 'Goal met', yellow: 'More than half', grey: 'Up to half', red: 'No study' };
export default function SummaryPage() {
  const { data } = useApp(); const { say, stop } = useVoice(); const [caption, setCaption] = useState(''); const [captionMs, setCaptionMs] = useState(0);
  const metrics = useMemo(() => buildSummary(data), [data]);
  const locked = metrics.level < 5 || metrics.sessionCount < 3;
  const level = levelInfo(totalXP(data.state.xpLog));
  const narration = summaryNarration(data.name, metrics);
  const narrated = useRef(false);
  useEffect(() => {
    if (locked || narrated.current) return;
    narrated.current = true;
    let previousLevel = 5;
    try { const saved = Number(sessionStorage.getItem('ascension-summary-voiced-level')); if (Number.isFinite(saved) && saved >= 5) previousLevel = saved; } catch { /* private mode */ }
    const newInsights = newlyUnlockedSummaryInsights(previousLevel, metrics.level);
    try { sessionStorage.setItem('ascension-summary-voiced-level', String(Math.max(previousLevel, metrics.level))); } catch { /* private mode */ }
    const text = summaryNarration(data.name, metrics, newInsights);
    setCaption(text); const handle = say(text); setCaptionMs(handle.estMs);
  }, [locked, data.name, metrics, say]);
  const speak = (text: string) => { stop(); setCaption(text); const h = say(text); setCaptionMs(h.estMs); };
  const earned = data.achievements.map(a => ACHIEVEMENTS.find(def => def.id === a.id)?.name ?? a.id);
  if (locked) return <>
    <PageHead kicker="The Archive · sealed" title="Productivity Summary">A personal record built from your real study history.</PageHead>
    <section className="summary-locked card" aria-label="Summary unlock requirements"><div className="summary-seal" aria-hidden="true">V</div><p className="onboarding-kicker">ARCHIVE ACCESS · LEVEL 5</p><h2>The record is still gathering strength</h2><p>Reach Level 5 and finish at least three study sessions to unlock your evolving Productivity Summary.</p><div className="summary-progress"><span>Current level</span><strong>Lv {metrics.level} · {metrics.xp} XP</strong><progress max={level.xpNeeded} value={level.xpInto} aria-label={`${level.xpInto} of ${level.xpNeeded} XP toward next level`}/></div><p className="muted">Study sessions recorded: {metrics.sessionCount} / 3</p><Link className="btnlink" href="/study">Continue your ascent</Link></section>
  </>;
  return <>
    <PageHead kicker="The Archive · personal record" title="Productivity Summary">A living report made only from the sessions, goals and milestones you have recorded.</PageHead>
    <div className="summary-actions"><span className="summary-level">LEVEL {metrics.level} · {metrics.rank} RANK · {metrics.xp.toLocaleString()} XP</span><button className="ghost" onClick={() => speak(narration)}>Hear my summary</button></div>
    {caption && <CaptionWindow text={caption} durationMs={captionMs} variant="speech" className="summary-caption"/>}
    <section className="summary-stats" aria-label="Lifetime summary statistics">
      <article className="summary-stat summary-stat-lead"><span>Total recorded study</span><strong>{summaryDuration(metrics.totalStudyMs)}</strong><small>Across study sessions and study-minute activities</small></article>
      <article className="summary-stat"><span>Sessions</span><strong>{metrics.sessionCount}</strong></article>
      <article className="summary-stat"><span>Average session</span><strong>{summaryDuration(metrics.averageSessionMs)}</strong></article>
      <article className="summary-stat"><span>Longest streak</span><strong>{metrics.longestStreak} <small>days</small></strong></article>
      <article className="summary-stat"><span>Best focus window</span><strong>{metrics.bestTime ?? '—'}</strong></article>
    </section>
    <div className="summary-grid">
      <section className="summary-panel" aria-label="Best study day"><p className="onboarding-kicker">PEAK RECORD</p><h2>Your strongest day</h2>{metrics.bestDay ? <><strong className="summary-highlight">{summaryDuration(metrics.bestDay.ms)}</strong><p>{dateLabel(metrics.bestDay.date)}</p></> : <p>No completed study days yet.</p>}{metrics.longestStreak > 0 && <p className="muted">Longest streak: {metrics.longestStreak} days{metrics.streakStart && metrics.streakEnd ? ` · ${dateLabel(metrics.streakStart)} – ${dateLabel(metrics.streakEnd)}` : ''}</p>}</section>
      <section className="summary-panel" aria-label="Daily goal outcomes"><p className="onboarding-kicker">GOAL OUTCOMES · PAST DAYS</p><h2>How the days landed</h2><div className="goal-outcomes">{(['green','yellow','grey','red'] as const).map(b => <div key={b}><i className={`goal-swatch goal-${b}`}/><span>{bandName[b]}</span><strong>{metrics.goalBands[b]}</strong></div>)}</div><p className="muted">Days without a saved historical goal are not assigned a guessed outcome.</p></section>
      <section className="summary-panel" aria-label="Most practiced missions"><p className="onboarding-kicker">FOCUS DISTRIBUTION</p><h2>Where your time went</h2>{metrics.topQuests.length ? <ol className="summary-bars">{metrics.topQuests.map((q, i) => { const max = metrics.topQuests[0].ms; return <li key={q.id}><div><span>{q.name}</span><strong>{summaryDuration(q.ms)}</strong></div><span className="summary-bar"><i style={{ width: `${Math.max(4, q.ms / max * 100)}%` }} data-order={i}/></span></li>; })}</ol> : <p className="muted">Quest time appears here after you record sessions.</p>}</section>
      <section className="summary-panel" aria-label="Level and XP"><p className="onboarding-kicker">CURRENT ASCENT</p><h2>Level {metrics.level}</h2><div className="summary-xp"><span>{metrics.xp.toLocaleString()} total XP</span><span>{metrics.nextLevelXp ? `${(metrics.nextLevelXp - metrics.xp).toLocaleString()} XP to next level` : 'Maximum level'}</span></div><progress max={level.xpNeeded} value={level.xpInto} aria-label={`${level.xpInto} of ${level.xpNeeded} XP toward next level`}/><p className="muted">Rank: {metrics.rank}</p></section>
      <section className="summary-panel" aria-label="Achievements"><p className="onboarding-kicker">MILESTONES RECORDED</p><h2>{metrics.achievements} achievements</h2>{earned.length?<ul className="summary-achievements">{earned.slice(-6).reverse().map((name,i)=><li key={`${name}-${i}`}>{name}</li>)}</ul>:<p className="muted">Earned milestones will be recorded here as you progress.</p>}</section>
    </div>
    <section className="summary-panel summary-unlocks" aria-label="Evolving summary insights"><p className="onboarding-kicker">THE ARCHIVE EVOLVES WITH YOU</p><h2>New records emerge at each level</h2>
      <div className="summary-unlock-list"><article className={metrics.level >= 6 ? 'unlocked' : ''}><span className="summary-unlock-level">LV 06</span><div><h3>Weekly trend</h3><p>Seven-day study rhythm with a day-by-day record.</p></div></article><article className={metrics.level >= 7 ? 'unlocked' : ''}><span className="summary-unlock-level">LV 07</span><div><h3>Mission comparison</h3><p>Compare total time spent across your quests.</p></div></article><article className={metrics.level >= 8 ? 'unlocked' : ''}><span className="summary-unlock-level">LV 08</span><div><h3>Time-of-day heatmap</h3><p>Discover when your recorded focus most often begins.</p></div></article></div>
      {metrics.level >= 6 && <div className="summary-insight"><h3>Last seven days</h3><div className="weekly-bars" aria-label="Study minutes for the last seven days">{metrics.weekly.map(d => <div key={d.date} title={`${dateLabel(d.date)} · ${summaryDuration(d.ms)}`}><span style={{ height: `${Math.max(d.ms ? 6 : 2, d.ms / Math.max(1, ...metrics.weekly.map(x => x.ms)) * 100)}%` }}/><small>{new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}</small></div>)}</div></div>}
      {metrics.level >= 7 && <div className="summary-insight"><h3>Mission comparison</h3><div className="summary-bars">{metrics.categories.filter(c => c.ms > 0).sort((a,b)=>b.ms-a.ms).map(q => <div key={q.id} className="summary-bar-row"><span>{q.name}</span><span className="summary-bar"><i style={{ width: `${Math.max(3, q.ms / Math.max(...metrics.categories.map(x=>x.ms),1)*100)}%` }}/></span><strong>{summaryDuration(q.ms)}</strong></div>)}</div></div>}
      {metrics.level >= 8 && <div className="summary-insight"><h3>Time-of-day heatmap · session starts</h3><div className="time-heat" role="img" aria-label="Number of completed study sessions started for each weekday and four-hour time window"><div className="time-heat-head"><span/> {['00–04','04–08','08–12','12–16','16–20','20–24'].map(x=><small key={x}>{x}</small>)}</div>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,weekday)=><div className="time-heat-row" key={day}><small>{day}</small>{metrics.timeHeat.filter(x=>x.weekday===weekday).map(x=><i key={x.bucket} data-count={Math.min(4,x.count)} aria-label={`${day}, ${['00–04','04–08','08–12','12–16','16–20','20–24'][x.bucket]}: ${x.count} sessions`}/>)}</div>)}</div></div>}
    </section>
    <p className="summary-footnote">As of {new Date().toLocaleDateString()} · Summary metrics update from your local save. No study history is sent anywhere.</p>
    <div className="summary-actions bottom"><Link className="ghost" href="/">Return to Dashboard</Link><button className="ghost" onClick={() => speak(narration)}>Replay Summary narration</button></div>
  </>;
}
