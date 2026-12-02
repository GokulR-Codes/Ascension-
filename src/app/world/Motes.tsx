'use client';
// Drifting mana motes on one fixed canvas. Bounded particle budget, DPR clamp, paused when the tab is hidden, and fully removed
// when effects are minimal / reduced motion. Positions come from a seeded PRNG; nothing here touches app state.
import { useEffect, useRef } from 'react';
import { clampDpr, EffectsLevel, mulberry32, particleBudget } from '@/lib/effects';

interface P { x: number; y: number; r: number; vy: number; vx: number; a: number; ph: number; hue: number }
export default function Motes({ level, focus, color }: { level: EffectsLevel; focus: boolean; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null); const live = useRef({ focus, color }); live.current = { focus, color };
  useEffect(() => {
    const cv = ref.current; if (!cv || level === 'minimal') return;
    let ctx: CanvasRenderingContext2D | null = null; try { ctx = cv.getContext('2d'); } catch { ctx = null; }
    if (!ctx) return;
    const rnd = mulberry32(20260101); let w = 0, h = 0, dpr = 1, parts: P[] = [], raf = 0, last = 0, run = true;
    const frameGap = level === 'full' ? 1000 / 40 : 1000 / 24;
    const make = (): P => ({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.9, vy: 0.004 + rnd() * 0.012, vx: (rnd() - 0.5) * 0.006, a: 0.18 + rnd() * 0.5, ph: rnd() * 6.28, hue: rnd() });
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight; dpr = clampDpr(window.devicePixelRatio, level); cv.width = Math.max(1, Math.floor(w * dpr)); cv.height = Math.max(1, Math.floor(h * dpr));
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = particleBudget(level, w, h, live.current.focus); while (parts.length < n) parts.push(make()); parts.length = Math.min(parts.length, n);
    };
    size(); const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null; ro?.observe(cv);
    const tick = (t: number) => {
      if (!run) return; raf = requestAnimationFrame(tick);
      if (t - last < frameGap) return; last = t;
      const n = particleBudget(level, w, h, live.current.focus); if (parts.length > n) parts.length = n; while (parts.length < n) parts.push(make());
      ctx!.clearRect(0, 0, w, h); const col = live.current.color;
      for (const p of parts) {
        p.y -= p.vy * (live.current.focus ? 0.5 : 1); p.x += p.vx + Math.sin(t / 3000 + p.ph) * 0.0004; if (p.y < -0.02) { p.y = 1.02; p.x = rnd(); } if (p.x < -0.02) p.x = 1.02; if (p.x > 1.02) p.x = -0.02;
        const tw = 0.6 + 0.4 * Math.sin(t / 1400 + p.ph); ctx!.globalAlpha = p.a * tw * (live.current.focus ? 0.7 : 1);
        ctx!.fillStyle = p.hue > 0.78 ? col : '#8FD0FF'; ctx!.beginPath(); ctx!.arc(p.x * w, p.y * h, p.r, 0, 6.2832); ctx!.fill();
      }
      ctx!.globalAlpha = 1;
    };
    const vis = () => { if (document.hidden) { run = false; cancelAnimationFrame(raf); } else if (!run) { run = true; raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', vis); raf = requestAnimationFrame(tick);
    return () => { run = false; cancelAnimationFrame(raf); ro?.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, [level]);
  return <canvas ref={ref} className="w-motes" aria-hidden="true" />;
}
