'use client';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '../AppProvider';
import { useVoice } from '../audio/useVoice';
import CaptionWindow from '../components/CaptionWindow';

interface TutorialApi { open: boolean; start: () => void; close: () => void }
const Ctx = createContext<TutorialApi>({ open: false, start: () => {}, close: () => {} });
export const useGuidedTutorial = () => useContext(Ctx);
export function GuidedTutorialProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false); const start = useCallback(() => setOpen(true), []); const close = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open, start, close }), [open, start, close]);
  return <Ctx.Provider value={value}>{children}<GuidedTutorialHost key={open ? 'active' : 'idle'} /></Ctx.Provider>;
}

const STEPS = [
  { title: 'Home · your command deck', path: '/', target: 'home', text: 'Your dashboard gathers today’s focus, current progression, the next mission and your recent record in one place.' },
  { title: 'Study · the focus chamber', path: '/study', target: 'study-timer', text: 'Choose a Quest and use the timestamp-based timer. Pause, resume or end a session here; only ending a session records study XP.' },
  { title: 'Quests · choose your subject', path: '/study', target: 'study-quests', text: 'Create and organise study Quests here. Switch the active Quest without duplicating time or XP.' },
  { title: 'Daily Progression · your record', path: '/progress', target: 'daily-progression', text: 'This heatmap shows exact study progress against the goal known for each date. Older dates without a saved target stay unclassified.' },
  { title: 'Quotes · a line for the road', path: '/', target: 'quotes', text: 'Read, save and cycle through original words for focus, time and the worlds ahead.' },
  { title: 'Levels · earned progression', path: '/', target: 'levels', text: 'Your level and attributes grow from recorded activity. The XP formula is tied to real actions, never animation.' },
  { title: 'Settings · make it yours', path: '/settings', target: 'settings-profile', text: 'Edit your name, portrait, daily goal, sound, voice and motion preferences. Your data stays on this device.' },
  { title: 'Summary · unlocked at Level 5', path: '/', target: 'summary-unlock', text: 'At Level 5, after enough recorded study, your productivity Summary opens. It uses your real records and gains new insights as you progress.' },
] as const;
interface Rect { top: number; left: number; width: number; height: number }
function GuidedTutorialHost() {
  const { open, close } = useGuidedTutorial(); const { data } = useApp(); const path = usePathname(); const router = useRouter(); const { say, stop } = useVoice();
  const [index, setIndex] = useState(0); const [rect, setRect] = useState<Rect | null>(null); const [captionMs, setCaptionMs] = useState(2500); const panel = useRef<HTMLDivElement>(null); const previousFocus = useRef<HTMLElement | null>(null); const spoken = useRef(''); const wasInert = useRef(false);
  const step = STEPS[index]; const text = step?.text ?? '';
  useEffect(() => {
    if (!open) { setRect(null); spoken.current = ''; return; }
    if (path !== step.path) { router.push(step.path); return; }
    let removeListeners = () => {};
    const tick = window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-guide="${step.target}"]`);
      if (!target) { setRect(null); panel.current?.querySelector<HTMLButtonElement>('button')?.focus(); return; }
      target.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'reduce' ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
      const updateRect = () => { const r = target.getBoundingClientRect(); setRect({ top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 }); };
      updateRect(); window.addEventListener('resize', updateRect); window.addEventListener('scroll', updateRect, true);
      removeListeners = () => { window.removeEventListener('resize', updateRect); window.removeEventListener('scroll', updateRect, true); };
      panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }, 160);
    return () => { window.clearTimeout(tick); removeListeners(); };
  }, [open, index, path, step, router]);
  useEffect(() => {
    if (!open) return;
    const root = document.getElementById('app-root'); previousFocus.current = document.activeElement as HTMLElement;
    if (root) { wasInert.current = root.inert; root.inert = true; } const old = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { if (root) root.inert = wasInert.current; document.body.style.overflow = old; previousFocus.current?.focus?.(); };
  }, [open]);
  useEffect(() => {
    if (!open) return; const id = `${index}:${data.name}`; if (spoken.current === id) return; spoken.current = id;
    stop(); const handle = say(`${data.name || 'Scholar'}. ${text}`); setCaptionMs(handle.estMs);
  }, [open, index, text, data.name, say, stop]);
  useEffect(() => () => stop(), [stop]);
  if (!open || !step) return null;
  const move = (n: number) => { if (n < 0 || n >= STEPS.length) return; setIndex(n); };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); stop(); close(); return; }
    if (e.key === 'Tab') { const buttons = [...(panel.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])]; if (!buttons.length) return; const first = buttons[0], last = buttons[buttons.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  };
  return <div className="guided-tutorial" role="dialog" aria-modal="true" aria-labelledby="guide-title" onKeyDown={onKeyDown}>
    {rect && <div className="guide-spotlight" aria-hidden="true" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />}
    <div className="guide-panel" ref={panel}>
      <div className="guide-progress" aria-label={`Step ${index + 1} of ${STEPS.length}`}>{STEPS.map((_, i) => <span key={i} className={i === index ? 'active' : i < index ? 'past' : ''} />)}</div>
      <p className="onboarding-kicker">FIELD GUIDE · {String(index + 1).padStart(2, '0')} / {STEPS.length}</p><h2 id="guide-title">{step.title}</h2>
      <CaptionWindow key={`guide-${index}`} text={`${data.name || 'Scholar'}. ${text}`} speaker="THE ARCHIVIST" durationMs={captionMs} className="guide-caption" />
      <div className="row guide-actions"><button type="button" className="ghost" onClick={() => { stop(); close(); }}>Skip tutorial</button><div className="row"><button type="button" className="ghost" disabled={index === 0} onClick={() => move(index - 1)}>Back</button>{index < STEPS.length - 1 ? <button type="button" className="btn" onClick={() => move(index + 1)}>Next</button> : <button type="button" className="btn" onClick={() => { stop(); close(); }}>Finish</button>}</div></div>
      <p className="guide-hint">Use Tab to move between controls · Esc to close</p>
    </div>
  </div>;
}
