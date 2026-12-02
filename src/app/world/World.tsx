'use client';
// The living background: CSS layers (always present, the safe fallback) + optional mana motes + one soft pointer light.
// Reads real state only (rank colour, running timer, latest saved pulse). Decorative: aria-hidden, pointer-events none.
import { useEffect, useRef } from 'react';
import { levelInfo, rankFor, totalXP } from '@/lib/engine';
import { rankColor } from '@/lib/visuals';
import { isFocusing } from '@/lib/hunter';
import { useApp } from '../AppProvider';
import { useEffectsCtx } from './effectsContext';
import Motes from './Motes';
import { lazy, Suspense } from 'react';
const Gate = lazy(() => import('./GateSigil'));

export default function World() {
  const { data, pulse } = useApp(); const { level } = useEffectsCtx(); const el = useRef<HTMLDivElement>(null);
  const rank = rankFor(levelInfo(totalXP(data.state.xpLog)).level).id; const focus = isFocusing(data.timer.active);
  const surge = pulse && (pulse.kinds.includes('level') || pulse.kinds.includes('rank')) ? (pulse.kinds.includes('rank') ? 'rank' : 'level') : undefined;
  useEffect(() => { const d = document.documentElement; d.dataset.rank = rank; d.dataset.fx = level; if (focus) d.dataset.focus = 'on'; else delete d.dataset.focus; if (surge) d.dataset.surge = surge; else delete d.dataset.surge; }, [rank, level, focus, surge]);
  // One shared pointer light, updated at most once per frame, desktop pointers only.
  useEffect(() => {
    if (level === 'minimal' || typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: coarse)').matches) return;
    let raf = 0, nx = 0.5, ny = 0.3; const apply = () => { raf = 0; el.current?.style.setProperty('--px', nx.toFixed(3)); el.current?.style.setProperty('--py', ny.toFixed(3)); };
    const mv = (e: PointerEvent) => { nx = e.clientX / Math.max(1, window.innerWidth); ny = e.clientY / Math.max(1, window.innerHeight); if (!raf) raf = requestAnimationFrame(apply); };
    window.addEventListener('pointermove', mv, { passive: true }); return () => { window.removeEventListener('pointermove', mv); if (raf) cancelAnimationFrame(raf); };
  }, [level]);
  return (
    <div className="world" ref={el} aria-hidden="true" data-fx={level} data-rank={rank} data-focus={focus ? 'on' : undefined} data-surge={surge}>
      <div className="w-base" />
      <Suspense fallback={null}><Gate /></Suspense>
      <div className="w-light" />
      <div className="w-mist m1" /><div className="w-mist m2" />
      {level !== 'minimal' && <Motes level={level} focus={focus} color={rankColor(rank)} />}
      <div className="w-surge" />
      <div className="w-vignette" />
    </div>
  );
}
