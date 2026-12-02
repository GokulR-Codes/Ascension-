'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buildSummary } from '@/lib/summary';
import { useApp } from '../AppProvider';
import { useVoice } from '../audio/useVoice';
import CaptionWindow from './CaptionWindow';

export default function SummaryGate() {
  const { data } = useApp(); const router = useRouter(); const { say, stop } = useVoice();
  const metrics = useMemo(() => buildSummary(data), [data]);
  const [visible, setVisible] = useState(false); const [opening, setOpening] = useState(false); const [line, setLine] = useState('');
  const action = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!metrics.eligible) return;
    try { if (sessionStorage.getItem('ascension-summary-seen') === '1') return; } catch { /* private mode: show the gate for this visit */ }
    setVisible(true);
  }, [metrics.eligible]);
  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    if (!visible) return;
    const root = document.getElementById('app-root'); if (root) root.inert = true;
    action.current?.focus();
    return () => { if (root) root.inert = false; };
  }, [visible]);
  if (!visible) return null;
  const open = () => {
    if (opening) return;
    const text = `Hunter ${data.name}, you have reached Level Five and recorded ${metrics.sessionCount} study sessions. The Archive doors open for you now. Your Productivity Summary awaits.`;
    setLine(text); setOpening(true);
    const handle = say(text);
    const navigate = () => {
      try { sessionStorage.setItem('ascension-summary-seen', '1'); } catch { /* continue */ }
      router.push('/summary');
    };
    void handle.done.then(navigate);
  };
  return <div className={`summary-gate${opening ? ' is-opening' : ''}`} role="dialog" aria-modal="true" aria-labelledby="summary-gate-title">
    <div className="gate-starfield" aria-hidden="true"/><div className="gate-doors" aria-hidden="true"><i/><i/></div>
    <div className="gate-content"><p className="onboarding-kicker">ARCHIVE ACCESS GRANTED · LEVEL 05</p><h2 id="summary-gate-title">The Record Opens</h2>
      <p className="gate-deck">Three sessions. One ascent. A new chapter of your progress is ready to be seen.</p>
      {line && <CaptionWindow text={line} durationMs={Math.max(1200, line.length * 58)} variant="impact" className="gate-caption"/>}
      <button ref={action} className="onboarding-begin" onClick={open} disabled={opening}>{opening ? 'Opening the Archive…' : 'Enter the Archive'}<span aria-hidden="true">↗</span></button>
      <p className="gate-foot">Your study timer and saved records remain untouched.</p>
    </div>
  </div>;
}
