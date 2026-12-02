'use client';
// Level-up cinematic. Preserve the dialog contract: role/name, Continue, Escape, focus trap,
// inert background and focus restoration. It never pauses or mutates the study timer.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as m from 'motion/react-m';
import { channelVolume, playLevelUpCinematic } from '@/lib/audio';
import { levelInfo, rankFor } from '@/lib/engine';
import { crossesLevelUpMilestone, levelUpVoiceLine } from '@/lib/levelup';
import { rankColorForLevel, sparks } from '@/lib/visuals';
import CaptionWindow from './CaptionWindow';
import { useVoice } from '../audio/useVoice';
import { useApp } from '../AppProvider';
import { useEffectsCtx } from '../world/effectsContext';
import type { LevelUp } from '../AppProvider';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function LevelUpDialog({ levelUp, onClose }: { levelUp: LevelUp; onClose: () => void }) {
  const { data } = useApp();
  const { say, stop } = useVoice();
  const { reduced } = useEffectsCtx();
  const box = useRef<HTMLDivElement>(null); const btn = useRef<HTMLButtonElement>(null); const close = useRef(onClose);
  const [shownLevel, setShownLevel] = useState(levelUp.from);
  const [canSkip, setCanSkip] = useState(false);
  const [captionMs, setCaptionMs] = useState<number>();
  close.current = onClose;

  const beforeTotal = Math.max(0, Number.isFinite(levelUp.xpBefore) ? levelUp.xpBefore : 0);
  const afterTotal = Math.max(beforeTotal, Number.isFinite(levelUp.xpAfter) ? levelUp.xpAfter : beforeTotal);
  const before = levelInfo(beforeTotal); const after = levelInfo(afterTotal);
  const gained = afterTotal - beforeTotal;
  const overflowPct = Math.min(125, before.pct + (gained / before.xpNeeded) * 100);
  const color = rankColorForLevel(levelUp.to); const rankId = rankFor(levelUp.to).id;
  const milestone = crossesLevelUpMilestone(levelUp.from, levelUp.to);
  const burst = useMemo(() => sparks(milestone ? 28 : 18, milestone ? 310 : 260), [milestone]);
  const spokenLine = useMemo(() => levelUpVoiceLine(data.name, levelUp.to), [data.name, levelUp.to]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const root = document.getElementById('app-root'); root?.setAttribute('inert', '');
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab') return;
      const f = Array.from(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1], at = document.activeElement;
      if (!box.current?.contains(at)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      root?.removeAttribute('inert');
      if (previous && previous.isConnected && previous !== document.body) previous.focus(); else document.querySelector<HTMLElement>('main')?.focus();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setCanSkip(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const volume = channelVolume(data.settings, 'cue');
    playLevelUpCinematic(volume, milestone || !!levelUp.rankUp);
  }, []);

  useEffect(() => {
    const handle = say(spokenLine); setCaptionMs(handle.estMs);
    return () => stop();
  }, [say, stop, spokenLine]);

  useEffect(() => {
    if (reduced || levelUp.to <= levelUp.from) { setShownLevel(levelUp.to); return; }
    const from = levelUp.from, distance = levelUp.to - levelUp.from, started = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - started) / 1050); const eased = 1 - Math.pow(1 - p, 3);
      setShownLevel(from + Math.floor(distance * eased));
      if (p < 1) raf = requestAnimationFrame(tick); else setShownLevel(levelUp.to);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [levelUp.from, levelUp.to, reduced]);

  return (
    <m.div ref={box} className={`overlay lu${milestone ? ' lu-milestone' : ''}`} role="dialog" aria-label="Level up" aria-modal="true" data-milestone={milestone ? 'true' : 'false'} style={{ ['--rk' as string]: color }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      <m.div className="lu-rays" aria-hidden="true" initial={{ opacity: 0, scale: 0.6, rotate: 0 }} animate={{ opacity: 1, scale: 1, rotate: 360 }} transition={{ opacity: { duration: 0.8 }, scale: { duration: 0.9, ease: [0.22, 1, 0.36, 1] }, rotate: { duration: 40, ease: 'linear', repeat: Infinity } }} />
      <m.div className="lu-flash" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [0, milestone ? 0.8 : 0.55, 0] }} transition={{ duration: milestone ? 1 : 0.72, times: [0, 0.2, 1] }} />
      <div className="lu-impact-frame" aria-hidden="true"><div className="lu-impact-lines" /><div className="lu-halo" /></div>
      <div className="lu-burst" aria-hidden="true">
        {burst.map((s, i) => <m.span key={i} className="spark" style={{ width: s.size, height: s.size }} initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }} animate={{ x: s.x, y: s.y, opacity: [0, 1, 0], scale: [0.4, 1.2, 0.2] }} transition={{ duration: milestone ? 1.7 : 1.3, delay: s.delay, ease: 'easeOut' }} />)}
      </div>
      <div className="lu-body">
        <m.div className="lu-rank-badge" aria-hidden="true" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.5 }}>{rankId}</m.div>
        <m.h1 initial={{ opacity: 0, scale: 0.7, letterSpacing: '0.5em' }} animate={{ opacity: 1, scale: 1, letterSpacing: '0.08em' }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>LEVEL UP</m.h1>
        <span className="lu-kicker">{milestone ? 'MILESTONE ASCENDED' : 'ASCENSION UNLOCKED'}</span>
        <m.div className="lu-levels" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5 }}>
          <span className="lu-from">Lv {levelUp.from}</span> <span aria-hidden="true">→</span> <m.span className="lu-to" aria-label={`Level ${levelUp.to}`} initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.25, 1] }} transition={{ delay: 0.6, duration: 0.6 }}>Lv {shownLevel}</m.span>
        </m.div>
        <m.div className="rank lu-rank" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>{levelUp.rankUp ? `New rank: ${levelUp.rankUp}` : levelUp.rank}</m.div>
        <div className="lu-xp-wrap">
          <div className="lu-xp-label"><span>XP OVERFLOW</span><span>+{gained} XP</span></div>
          <div className="lu-xp-track" role="progressbar" aria-label="Experience progress after level up" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(after.pct)} aria-valuetext={`${Math.round(after.pct)} percent; ${Math.round(after.xpInto)} of ${after.xpNeeded} XP to the next level`}>
            <m.div className="lu-xp-fill" initial={{ width: `${before.pct}%` }} animate={{ width: [`${before.pct}%`, `${overflowPct}%`, `${after.pct}%`] }} transition={{ duration: 1.35, times: [0, 0.68, 1], ease: ['easeOut', 'easeInOut'] }} />
          </div>
          <div className="lu-xp-readout">{Math.round(after.xpInto)} / {after.xpNeeded} XP to next level</div>
        </div>
        <m.p className="muted lu-line" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>You have surpassed the person you were yesterday.</m.p>
        <CaptionWindow text={spokenLine} durationMs={captionMs} speaker={data.name} variant={milestone ? 'impact' : 'burst'} className="lu-caption" />
        <div className="lu-actions">
          <button ref={btn} onClick={() => close.current()}>Continue</button>
          {canSkip && <button className="ghost lu-skip" onClick={() => close.current()}>Skip celebration</button>}
        </div>
      </div>
    </m.div>
  );
}
