'use client';
import { useEffect, useState } from 'react';

/** Short numeric count-up for changing totals. Reduced-motion users receive the final value immediately. */
export default function MotionCount({ value, label }: { value: number; label?: string }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const reduced = document.documentElement.dataset.motion === 'reduce' ||
      (document.documentElement.dataset.motion !== 'full' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced || !Number.isFinite(value)) { setShown(value); return; }
    let frame = 0; const from = shown; const start = performance.now(); const duration = 420;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration); const eased = 1 - (1 - t) ** 3;
      setShown(Math.round(from + (value - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="motion-count" aria-label={label ? `${shown} ${label}` : String(shown)}>{shown}</span>;
}
