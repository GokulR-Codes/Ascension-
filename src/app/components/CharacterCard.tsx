'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { levelInfo, totalXP, rankFor } from '@/lib/engine';
import { rankColor } from '@/lib/visuals';
import { activeMs, sessionStatus, studySummary, formatDuration } from '@/lib/timer';
import { useApp } from '../AppProvider';
import { Icon, RankEmblem } from './Icons';
import HunterStage from './HunterStage';
import type { Quest } from '@/lib/engine';

function Observatory({rank}:{rank:string}) {
  const {data,update}=useApp(); const [paused,setPaused]=useState(false),[onscreen,setOnscreen]=useState(false),[tabVisible,setTabVisible]=useState(true);
  const ref=useMemo(()=>({node:null as HTMLDivElement|null}),[]);
  useEffect(()=>{const n=ref.node;if(!n)return;const io=new IntersectionObserver(e=>setOnscreen(e[0]?.isIntersecting??false),{threshold:.08});io.observe(n);return()=>io.disconnect()},[ref]);
  useEffect(()=>{const f=()=>setTabVisible(document.visibilityState==='visible');document.addEventListener('visibilitychange',f);return()=>document.removeEventListener('visibilitychange',f)},[]);
  const systemReduce=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  const saveData=typeof navigator!=='undefined'&&'connection' in navigator&&(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData===true;
  const motionAllowed=data.settings.effects!=='minimal'&&data.settings.reducedMotion!=='on'&&!systemReduce;
  const play=motionAllowed&&!paused&&onscreen&&tabVisible&&!saveData;
  useEffect(()=>{const v=ref.node?.querySelector('video');if(!v)return;if(play){if(!v.src){v.src='/observatory-loop.mp4';v.load()}void v.play().catch(()=>{v.dataset.failed='yes'})}else v.pause()},[play,ref]);
  const toggleSound=()=>update(d=>({...d,settings:{...d.settings,sound:{...d.settings.sound,enabled:!d.settings.sound.enabled}}}));
  return <div className="observatory" ref={n=>{ref.node=n}} data-playing={play} data-paused={paused} aria-label="Observatory scene">
    <picture className="scene-poster"><source media="(max-width: 700px)" srcSet="/observatory-mobile.webp"/><img src="/observatory-desktop.webp" alt="" fetchPriority="high"/></picture>
    <video className="scene-video" muted playsInline loop preload="none" poster="/observatory-loop-poster.webp" aria-hidden="true" tabIndex={-1} onCanPlay={e=>e.currentTarget.dataset.ready='yes'} onError={e=>{e.currentTarget.dataset.failed='yes'}} />
    <div className="scene-shade"/><div className="scene-rank-mark" aria-hidden="true" style={{color:`var(--rk-${rank},var(--rk))`}}/>
    <div className="scene-controls"><button type="button" className="scene-control" disabled={!motionAllowed} aria-label={paused?'Play scene motion':'Pause scene motion'} aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?'Play motion':'Pause motion'}</button><button type="button" className="scene-control" aria-label={data.settings.sound.enabled?'Mute sound effects':'Enable sound effects'} aria-pressed={data.settings.sound.enabled} onClick={toggleSound}>{data.settings.sound.enabled?'Sound on':'Sound off'}</button></div>
  </div>
}

export default function CharacterCard({nextQuest,streak,longest,atRisk}:{nextQuest?:Quest;streak?:number;longest?:number;atRisk?:boolean}) {
  const { data, update } = useApp(); const mode=data.settings.character;const total=totalXP(data.state.xpLog);const info=levelInfo(total);const rank=rankFor(info.level);const color=rankColor(rank.id);const a=data.timer.active;
  const [now,setNow]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);const f=()=>setNow(Date.now());document.addEventListener('visibilitychange',f);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',f)}},[]);
  const todaySummary=useMemo(()=>studySummary(data.timer,now),[data.timer,now]);const todayMs=todaySummary.today;const elapsed=a?activeMs(a,now):0;const next=rankFor(info.level+1).id!==rank.id;
  const upload=(f?:File)=>{if(!f)return;const img=new Image(),url=URL.createObjectURL(f);img.onload=()=>{const s=Math.min(1,640/img.width),c=document.createElement('canvas');c.width=img.width*s;c.height=img.height*s;c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);update(x=>({...x,avatar:c.toDataURL('image/jpeg',.85)}));URL.revokeObjectURL(url)};img.src=url};
  return <section className={`hero hero-${mode}`} aria-label="Hunter status" style={{['--rk' as string]:color}}>
    {mode!=='hidden'&&<div className="hero-stage"><Observatory rank={rank.id}/><HunterStage mode={mode==='minimal'?'minimal':'full'}/></div>}
    <div className="hero-id"><div className="focus-lead"><div className="today-date">{new Date(now).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div><div className="focus-label">Today's focus</div><div className="focus-total" data-stat="today-focus">{formatDuration(todayMs)}</div>
      <div className="hero-actions">{a?<Link className="btnlink" href="/study">{Icon.play(18)}{sessionStatus(a)==='paused'?'Resume session':'Return to focus'}</Link>:<Link className="btnlink" href="/study#start">{Icon.play(18)}Start focus session</Link>}</div>
      {a&&<div className="active-elapsed"><span>Current session</span><strong>{formatDuration(elapsed)}</strong><span className="session-state">{sessionStatus(a)==='paused'?'Paused':'In progress'}</span></div>}
    </div>
    <div className="identity-plate"><div className="id-row"><div className="avatar framed" data-rank={rank.id}><img src={data.avatar??'/avatar-default.svg'} alt="Your character portrait"/><span className="rank-chip" aria-hidden="true">{rank.id}</span><label>Change portrait<input type="file" accept="image/*" hidden onChange={e=>upload(e.target.files?.[0])}/></label></div><div className="id-name"><input aria-label="Character name" value={data.name} onChange={e=>{const v=e.target.value;update(d=>({...d,name:v.slice(0,40)}))}} className="namefield"/><div className="rank"><RankEmblem rank={rank.id} size={26}/><span>{rank.id} Rank · {rank.name}</span></div></div><div className="core-ring" aria-hidden="true"><svg viewBox="0 0 144 144"><circle cx="72" cy="72" r="62" fill="none" stroke="var(--line-2)" strokeWidth="7"/><circle className="core-arc" cx="72" cy="72" r="62" fill="none" stroke="var(--rk)" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${info.pct/100*2*Math.PI*62} ${2*Math.PI*62}`} transform="rotate(-90 72 72)"/></svg><div className="core-mid"><div className="lvl display">Lv {info.level}</div></div></div></div>
      <div className="bar xpbar" role="progressbar" aria-label="Progress to next level" aria-valuenow={Math.round(info.pct)} aria-valuemin={0} aria-valuemax={100}><div className="fill sheen" style={{width:`${info.pct}%`}}/></div><div className="muted">{info.xpInto} / {info.xpNeeded} XP to next level · {total} total XP</div><p className="core-sub">{next?'Next level reaches a new rank.':`Level ${info.level+1} is next.`}</p>
    </div></div>
    <div className="scene-foot"><Link href={nextQuest?'/quests':'/quests#new'} className="scene-foot-row"><span>{nextQuest?'Next open mission':'Open missions'}</span><strong>{nextQuest?.title??'Create a quest'}</strong><span>{nextQuest?`+${nextQuest.xpReward} XP`:'＋'}</span></Link><Link href="/progress" className="scene-foot-row"><span>Current streak</span><strong>{streak??0} {(streak??0)===1?'day':'days'}</strong><span>{atRisk?'At risk today':`Longest ${longest??0}d`}</span></Link></div>
  </section>
}
