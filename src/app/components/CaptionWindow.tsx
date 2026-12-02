'use client';
// Manga caption window: speech (rounded), burst (jagged, excited), thought (tips) and impact (bold emphasis), with a typewriter reveal.
// The full text is always present for assistive tech; the visual reveal is decoration. Clicking the window completes the reveal.
import { useEffect, useMemo, useRef, useState } from 'react';
import { chars, revealCount, typeMs } from '@/lib/typewriter';
import { useEffectsCtx } from '../world/effectsContext';

export type CaptionVariant = 'speech' | 'burst' | 'thought' | 'impact';
export interface CaptionProps {
  text: string; variant?: CaptionVariant; speaker?: string; tail?: 'left' | 'right' | 'none';
  /** Spoken duration (ms) to pace the typewriter against; defaults to ~32 ms per character. */
  durationMs?: number; onDone?: () => void; announce?: boolean; className?: string;
}
export default function CaptionWindow({ text, variant = 'speech', speaker, tail = 'left', durationMs, onDone, announce = true, className = '' }: CaptionProps) {
  const { reduced } = useEffectsCtx(); const list = useMemo(() => chars(text), [text]); const [n, setN] = useState(reduced ? list.length : 0);
  const done = useRef(onDone); done.current = onDone; const finish = useRef<() => void>(() => {});
  useEffect(() => {
    if (reduced || !list.length) { setN(list.length); done.current?.(); return; }
    setN(0); const total = typeMs(list.length, durationMs); const t0 = performance.now(); let raf = 0, last = -1, ended = false;
    const end = () => { if (ended) return; ended = true; cancelAnimationFrame(raf); setN(list.length); done.current?.(); };
    finish.current = end;
    const tick = () => { const c = revealCount(list.length, performance.now() - t0, total); if (c !== last) { last = c; setN(c); } if (c >= list.length) end(); else raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => { ended = true; cancelAnimationFrame(raf); };
  }, [list, durationMs, reduced]);
  const complete = n >= list.length;
  return (
    <figure className={`cap cap-${variant} tail-${tail} ${className}`} data-complete={complete} onClick={() => finish.current()}>
      {speaker && <figcaption className="cap-name">{speaker}</figcaption>}
      <div className="cap-frame" aria-hidden="true" />
      <p className="cap-text" aria-hidden="true">{list.slice(0, n).join('')}{!complete && <span className="cap-caret" />}<span className="cap-rest">{list.slice(n).join('')}</span></p>
      {announce ? <p className="sr" role="status">{text}</p> : <p className="sr">{text}</p>}
    </figure>
  );
}
