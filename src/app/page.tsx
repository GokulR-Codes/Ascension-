'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import * as m from 'motion/react-m';
import { dueState, sortQuests } from '@/lib/engine';
import { buildDaily, computeStreaks } from '@/lib/contrib';
import { dayKey } from '@/lib/dates';
import { badgeText, unreadCount } from '@/lib/inbox';
import { sourceLabel } from '@/lib/hunter';
import { useApp } from './AppProvider';
import CharacterCard from './components/CharacterCard';
import AttributesPanel from './components/AttributesPanel';
import Nudges from './components/Nudges';
import QuoteCard from './components/QuoteCard';
import WeeklyRecap from './components/WeeklyRecap';
import CharacterMood from './components/CharacterMood';
import EmptyState from './components/EmptyState';
import TourInvite from './world/TourInvite';
import { buildSummary, summaryDuration } from '@/lib/summary';
const item={hidden:{opacity:0,y:10},show:{opacity:1,y:0,transition:{duration:.35,ease:[.22,1,.36,1] as const}}};
export default function Dashboard(){
 const {data}=useApp();const now=Date.now(),today=dayKey(now);
 const open=useMemo(()=>sortQuests(data.state.quests,today).filter(q=>q.status==='open'),[data.state.quests,today]);
 const due=open.filter(q=>{const d=dueState(q,today);return d==='overdue'||d==='today'});const next=due[0]??open[0];
 const streak=useMemo(()=>computeStreaks(buildDaily(data,now),today),[data]);const unread=unreadCount(data.notices),log=data.notices.slice(0,4);const summary=useMemo(()=>buildSummary(data,now),[data,now]);
 return <m.div className="dash" initial="hidden" animate="show" transition={{staggerChildren:.06}} variants={{hidden:{},show:{}}}>
  <m.div variants={item} data-guide="home"><CharacterCard nextQuest={next} streak={streak.current} longest={streak.longest} atRisk={streak.atRisk}/></m.div>
  <m.div variants={item}><CharacterMood streak={streak.current} atRisk={streak.atRisk}/></m.div>
  {streak.atRisk&&<m.section variants={item} className="streak-reminder" aria-label="Streak at risk reminder"><svg className="streak-flame" viewBox="0 0 32 38" aria-hidden="true"><path fill="currentColor" d="M18 1c1 8-6 10-4 17-3-2-4-5-4-8C4 16 2 21 2 26a14 14 0 0 0 28 0c0-10-6-18-12-25Z"/><path fill="var(--bg-1)" d="M17 20c0 4-5 5-4 10a5 5 0 0 0 10 0c0-4-2-7-6-10Z"/></svg><div className="streak-reminder-copy"><strong>Your {streak.current}-day streak is still alive</strong><span>Before your local day ends, study for five minutes, log an activity, or finish a mission to keep the rhythm going.</span></div><Link className="btnlink" href="/study#start">Start a focus block</Link></m.section>}
  <m.div variants={item}><WeeklyRecap/></m.div>
  <m.div variants={item}><TourInvite/></m.div>
  <div className="dash-grid dashboard-lower">
   <m.section variants={item} className="sect contribution-ledger" aria-label="XP history"><div className="row between"><h2 className="sect-title">What did I do?</h2><Link className="more" href="/activity">Activity journal</Link></div>
    {data.state.xpLog.length===0&&data.activities.length===0&&data.timer.sessions.length===0&&<EmptyState title="Your archive is quiet" description="Study sessions and logged activity will gather here as you make progress." action="Start your first focus" href="/study#start"/>}
    {[...data.state.xpLog].reverse().slice(0,6).map(t=><div key={t.id} className="quest"><span>{t.reason}<span className="muted src"> · {sourceLabel(t.sourceType)}</span></span><span className="muted">+{t.amount} XP · {new Date(t.timestamp).toLocaleString()}</span></div>)}
    {data.activities.slice(-3).reverse().map(a=><div key={a.id} className="quest"><span>{a.title||a.kind}<span className="muted src"> · {a.date}</span></span><span className="muted">{a.value} {a.kind}</span></div>)}
   </m.section>
   <m.section variants={item} className="sect" aria-label="System log"><div className="row between"><h2 className="sect-title">Latest notices</h2><Link className="more" href="/inbox">{unread?`${badgeText(unread)} unread`:'Open inbox'}</Link></div>
    {log.length===0?<EmptyState title="No new transmissions" description="Level-ups, rank-ups, achievements and streaks will be recorded here." action="View achievements" href="/achievements"/>:log.map(n=><div key={n.id} className={`log-row${n.read?'':' unread'}`}><span className="pill">{n.kind}</span><span>{n.text}</span></div>)}
   </m.section>
  </div>
  <m.section variants={item} className="sect progress-summary" aria-label="How am I progressing?" data-guide="levels"><div className="row between"><h2 className="sect-title">How am I progressing?</h2><Link className="more" href="/progress">Open progress</Link></div><AttributesPanel/></m.section>
  <m.section variants={item} className={`summary-unlock${summary.eligible?' summary-ready':''}`} aria-label="Productivity Summary unlock" data-guide="summary-unlock"><div><p className="onboarding-kicker">THE ARCHIVE · LEVEL 5</p><h2>Productivity Summary</h2><p className="muted">{summary.eligible?`Your record is ready: ${summaryDuration(summary.totalStudyMs)} studied across ${summary.sessionCount} sessions.`:`Reach Level 5 and record three study sessions to open a report built from your real progress. Current: Level ${summary.level} · ${summary.sessionCount}/3 sessions.`}</p>{summary.eligible&&<Link className="more" href="/summary">Open your evolving Summary ↗</Link>}</div><span className="summary-lock" aria-hidden="true">{summary.eligible?'✦':'⌑'}</span></m.section>
  <m.div variants={item}><Nudges/></m.div><m.div variants={item}><QuoteCard/></m.div>
 </m.div>
}
