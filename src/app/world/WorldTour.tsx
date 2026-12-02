'use client';
// World tour: four skippable chapters, scroll-driven, personalised from REAL saved data. Decorative scenes are CSS/SVG only.
// Accessibility: modal dialog, focus trapped and restored, Esc = skip, app behind is inert, reduced motion = static chapters.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ACHIEVEMENTS, TIERS, achievementProgress } from '@/lib/achievements';
import { QUEST_XP, RANKS, Difficulty, levelInfo, rankFor, totalXP } from '@/lib/engine';
import { useApp } from '../AppProvider';
import HunterStage from '../components/HunterStage';
import { DifficultySeal, Icon, RankEmblem, TierSigil } from '../components/Icons';
import { useTour } from './tourContext';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const CHAPTERS = [{ id: 'awakening', name: 'Awakening' }, { id: 'gate', name: 'First Gate' }, { id: 'throne', name: 'Throne' }, { id: 'army', name: 'Shadow Army' }] as const;

export default function WorldTour() {
  const { data, update } = useApp(); const tour = useTour(); const box = useRef<HTMLDivElement>(null); const scroller = useRef<HTMLDivElement>(null); const closeBtn = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(0); const [pct, setPct] = useState(0); const close = useRef<() => void>(() => {});
  const finish = () => { if (!data.settings.tourDone) update(d => ({ ...d, settings: { ...d.settings, tourDone: true } })); tour.close(); };
  close.current = finish;
  const info = levelInfo(totalXP(data.state.xpLog)); const rank = rankFor(info.level);
  const rows = useMemo(() => achievementProgress(data, Date.now()), [data]); const got = rows.filter(r => r.unlockedAt).length;
  const open = data.state.quests.filter(q => q.status === 'open').length;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null; const root = document.getElementById('app-root'); root?.setAttribute('inert', ''); closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab') return; const f = Array.from(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []); if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (!box.current?.contains(at)) { e.preventDefault(); first.focus(); } else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); root?.removeAttribute('inert'); if (previous && previous.isConnected && previous !== document.body) previous.focus(); else document.querySelector<HTMLElement>('main')?.focus(); };
  }, []);
  // active chapter from scroll position; progress bar = scroll ratio
  useEffect(() => {
    const sc = scroller.current; if (!sc) return;
    const on = () => { const max = sc.scrollHeight - sc.clientHeight; setPct(max > 0 ? (sc.scrollTop / max) * 100 : 0); const mid = sc.scrollTop + sc.clientHeight * 0.5; const els = Array.from(sc.querySelectorAll<HTMLElement>('[data-chapter]')); let idx = 0; els.forEach((el, i) => { if (el.offsetTop <= mid) idx = i; }); setActive(idx); };
    on(); sc.addEventListener('scroll', on, { passive: true }); return () => sc.removeEventListener('scroll', on);
  }, []);
  const go = (i: number) => { const el = scroller.current?.querySelectorAll<HTMLElement>('[data-chapter]')[i]; el?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  return (
    <div className="overlay tour" ref={box} role="dialog" aria-modal="true" aria-label="World tour" data-active={CHAPTERS[active].id}>
      <div className="tour-bar" aria-hidden="true"><div className="tour-bar-fill" style={{ width: `${pct}%` }} /></div>
      <div className="tour-top">
        <div className="tour-chapters" role="group" aria-label="Chapters">{CHAPTERS.map((c, i) => <button key={c.id} className={`ghost sm${i === active ? ' on' : ''}`} aria-current={i === active ? 'step' : undefined} onClick={() => go(i)}>{i + 1}. {c.name}</button>)}</div>
        <button ref={closeBtn} className="ghost sm" onClick={finish}>{Icon.skip(16)}Skip tour</button>
      </div>
      <div className="tour-scroll" ref={scroller} tabIndex={0} aria-label="Tour chapters, scroll to continue">
        <section className="chap" data-chapter="awakening" data-on={active === 0 ? 'yes' : 'no'} aria-labelledby="ch1">
          <div className="chap-art"><HunterStage /></div>
          <div className="chap-text"><span className="kicker">Chapter 1</span><h2 id="ch1" className="display">Awakening</h2>
            <p>{data.name || 'Hunter'}, you are <strong>Level {info.level}</strong>, rank <strong>{rank.id} · {rank.name}</strong>. Every minute you study and every task you finish becomes experience that you can see.</p>
            <p>Nothing on screen is invented: your level comes from your saved XP ledger, and the hunter only reacts to things you really did.</p>
            <button className="ghost" onClick={() => go(1)}>Next: First Gate</button></div>
        </section>
        <section className="chap" data-chapter="gate" data-on={active === 1 ? 'yes' : 'no'} aria-labelledby="ch2">
          <div className="chap-art"><svg className="gate-art" viewBox="0 0 240 300" aria-hidden="true" focusable="false"><g fill="none" stroke="var(--rk)" strokeWidth="2"><path d="M30 290V110C30 50 70 14 120 14s90 36 90 96v180" /><path className="gate-in" d="M62 290V116c0-34 24-58 58-58s58 24 58 58v174Z" fill="var(--rk-soft)" /><circle className="gate-ring" cx="120" cy="150" r="44" strokeDasharray="3 7" /><path d="M20 290h200" /></g></svg></div>
          <div className="chap-text"><span className="kicker">Chapter 2</span><h2 id="ch2" className="display">First Gate</h2>
            <p>Gates are your missions. Pick a difficulty; the harder the gate, the more XP it pays when you clear it.</p>
            <ul className="seal-list">{(Object.keys(QUEST_XP) as Difficulty[]).map(k => <li key={k} className={`d-${k}`}><DifficultySeal d={k} size={26} /><span>{k.charAt(0) + k.slice(1).toLowerCase()}</span><strong className="xp">+{QUEST_XP[k]} XP</strong></li>)}</ul>
            <p className="muted">{open > 0 ? `You have ${open} open ${open === 1 ? 'mission' : 'missions'} waiting.` : 'You have no open missions yet.'}</p>
            <div className="row"><Link className="btnlink" href="/quests#new" onClick={finish}>{Icon.plus(18)}Post a mission</Link><Link className="btnlink ghost" href="/study#start" onClick={finish}>{Icon.play(18)}Start focus</Link></div></div>
        </section>
        <section className="chap" data-chapter="throne" data-on={active === 2 ? 'yes' : 'no'} aria-labelledby="ch3">
          <div className="chap-art"><ol className="rank-ladder" aria-label="Rank ladder">{[...RANKS].reverse().map(r => <li key={r.id} className={r.id === rank.id ? 'here' : info.level >= r.min ? 'past' : ''} style={{ ['--rk' as string]: `var(--rk-${r.id})` }}><RankEmblem rank={r.id} size={34} /><span>{r.id} · {r.name}</span><span className="muted">Lv {r.min}+</span></li>)}</ol></div>
          <div className="chap-text"><span className="kicker">Chapter 3</span><h2 id="ch3" className="display">Throne</h2>
            <p>Levels need more XP each time, and every few levels you climb to a new rank. Your atmosphere changes colour with your rank.</p>
            <p>You need <strong>{info.xpNeeded - info.xpInto} XP</strong> to reach Level {info.level + 1}.</p>
            <button className="ghost" onClick={() => go(3)}>Next: Shadow Army</button></div>
        </section>
        <section className="chap" data-chapter="army" data-on={active === 3 ? 'yes' : 'no'} aria-labelledby="ch4">
          <div className="chap-art"><div className="army" aria-hidden="true">{TIERS.map(t => <div key={t} className={`army-tier tier-${t}`}><TierSigil tier={t} size={54} /><span>{rows.filter(r => r.def.tier === t && r.unlockedAt).length}/{rows.filter(r => r.def.tier === t).length}</span></div>)}</div></div>
          <div className="chap-text"><span className="kicker">Chapter 4</span><h2 id="ch4" className="display">Shadow Army</h2>
            <p>Achievements are your army. You have unlocked <strong>{got} of {ACHIEVEMENTS.length}</strong>. Each pays bonus XP once, and its record stays in the archive.</p>
            <div className="row"><Link className="btnlink" href="/achievements" onClick={finish}>Open the archive</Link><button onClick={finish}>Begin</button></div></div>
        </section>
      </div>
    </div>
  );
}
