'use client';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { dayKey } from '@/lib/dates';
import { setGoalForDate } from '@/lib/settings';
import { useApp } from './AppProvider';
import { useVoice } from './audio/useVoice';
import CaptionWindow from './components/CaptionWindow';
import AvatarPicker from './components/AvatarPicker';

type Step = 'welcome' | 'name' | 'portrait' | 'goal';
interface SpokenLine { id: number; text: string; durationMs: number }
const INTRO = 'The observatory is awake. Tell me the name you want this world to remember.';
export default function OnboardingGate() {
  const { data, update } = useApp(); const { say, stop } = useVoice();
  const [step, setStep] = useState<Step>('welcome'); const [name, setName] = useState(''); const [portrait, setPortrait] = useState<string | null>(null);
  const [hours, setHours] = useState(Math.max(0.5, Math.min(16, Math.round(data.settings.dailyGoalMinutes / 30) / 2))); const [goalDraft, setGoalDraft] = useState(hours.toFixed(1));
  const [error, setError] = useState(''); const [line, setLine] = useState<SpokenLine | null>(null); const seq = useRef(0); const nameRef = useRef<HTMLInputElement>(null); const welcomeRef = useRef<HTMLButtonElement>(null); const panelRef = useRef<HTMLElement>(null);
  const speak = (text: string) => { stop(); const handle = say(text); setLine({ id: ++seq.current, text, durationMs: handle.estMs }); };

  useEffect(() => {
    const root = document.getElementById('app-root'); if (!root) return;
    const previous = root.inert; root.inert = true; const oldOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { root.inert = previous; document.body.style.overflow = oldOverflow; };
  }, []);
  useEffect(() => { const raf = requestAnimationFrame(() => { const target = step === 'welcome' ? welcomeRef.current : step === 'name' ? nameRef.current : panelRef.current?.querySelector<HTMLElement>('input:not([disabled]),button:not([disabled])'); target?.focus(); }); return () => cancelAnimationFrame(raf); }, [step]);
  useEffect(() => () => stop(), [stop]);
  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const items = [...(e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),[tabindex="0"]'))];
    if (!items.length) return; const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const begin = () => { setStep('name'); setError(''); speak(INTRO); };
  const saveNameAndContinue = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) { setError('Enter the name you want your character to use.'); nameRef.current?.focus(); return; }
    if (clean.length > 40) { setError('Use 40 characters or fewer.'); nameRef.current?.focus(); return; }
    if (!/^[\p{L}\p{M}\p{N} _.'-]+$/u.test(clean)) { setError('Use letters, numbers, spaces, apostrophes, periods or hyphens.'); nameRef.current?.focus(); return; }
    setName(clean); update(d => ({ ...d, name: clean })); setError(''); setStep('portrait'); speak(`${clean}, your name will echo through these halls. Choose a portrait if you wish; your original hunter remains ready either way.`);
  };
  const toGoal = () => { setStep('goal'); speak(`The path is yours, ${name}. Choose a daily study goal that feels challenging and sustainable.`); };
  const validGoal = (raw: string) => { const n = Number(raw); return raw.trim() !== '' && Number.isFinite(n) && n >= 0.5 && n <= 16 && Math.round(n * 2) === n * 2; };
  const commitGoalDraft = () => { if (!validGoal(goalDraft)) { setError('Enter 0.5–16 hours in half-hour steps.'); return false; } const n = Number(goalDraft); setHours(n); setGoalDraft(n.toFixed(1)); setError(''); return true; };
  const finish = () => {
    if (!commitGoalDraft()) return;
    const chosenHours = Number(goalDraft); const minutes = Math.round(chosenHours * 60); const date = dayKey(Date.now());
    const text = `Then it begins, ${name}. Your ${chosenHours} hour daily goal is set. Every focused minute moves you forward.`;
    stop(); const handle = say(text); setLine({ id: ++seq.current, text, durationMs: handle.estMs });
    void handle.done.then(() => update(d => ({ ...d, name: name.trim(), avatar: portrait ?? d.avatar, settings: { ...setGoalForDate(d.settings, date, minutes), onboardingComplete: true } })));
  };
  const changeHours = (raw: string) => { const n = Number(raw); if (Number.isFinite(n)) { const next = Math.min(16, Math.max(0.5, Math.round(n * 2) / 2)); setHours(next); setGoalDraft(next.toFixed(1)); setError(''); } };

  return <div className="onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" onKeyDown={trap}>
    <div className="onboarding-backdrop" aria-hidden="true" />
    <div className="onboarding-lines" aria-hidden="true" />
      <section ref={panelRef} className={`onboarding-panel onboarding-${step}`}>
      <header className="onboarding-brand"><span className="onboarding-mark" aria-hidden="true">◆</span><span>ASCENSION</span><span className="onboarding-chapter">THE FOCUS ARC</span></header>
      {step === 'welcome' && <div className="onboarding-welcome">
        <p className="onboarding-kicker">YOUR NEXT CHAPTER BEGINS</p><h1 id="onboarding-title">ASCENSION</h1>
        <p className="onboarding-lede">A world built one deliberate hour at a time.</p>
        <div className="onboarding-hunter" aria-hidden="true"><img src="/avatar-default.svg" alt="" /></div>
        <button ref={welcomeRef} type="button" className="onboarding-begin" onClick={begin}><span>Tap to Begin</span><span aria-hidden="true">↗</span></button>
        <p className="onboarding-hint">Press Enter or Space to enter</p>
      </div>}
      {step === 'name' && <div className="onboarding-content">
        <p className="onboarding-kicker">CHAPTER 01 · THE CALLING</p><h1 id="onboarding-title">What shall I call you?</h1>
        <p className="onboarding-copy">Your name will appear in greetings and milestones. You can change it later in Settings.</p>
        <label className="onboarding-label" htmlFor="ascension-name">Your name</label><input ref={nameRef} id="ascension-name" autoComplete="given-name" maxLength={40} value={name} onChange={e => { setName(e.target.value); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') saveNameAndContinue(); }} placeholder="Enter a name" />
        {error && <p className="err" role="alert">{error}</p>}
        <button type="button" className="onboarding-next" onClick={saveNameAndContinue}>Continue <span aria-hidden="true">→</span></button>
      </div>}
      {step === 'portrait' && <div className="onboarding-content">
        <p className="onboarding-kicker">CHAPTER 02 · YOUR SIGIL</p><h1 id="onboarding-title">Choose your portrait</h1>
        <p className="onboarding-copy">Optional. Upload and crop an image, or keep the original ASCENSION hunter artwork.</p>
        <AvatarPicker title="Your portrait" value={portrait} onChange={setPortrait} allowRemove={false} />
        <div className="row onboarding-actions"><button type="button" className="ghost" onClick={toGoal}>Skip portrait</button><button type="button" className="onboarding-next" onClick={toGoal}>Continue <span aria-hidden="true">→</span></button></div>
      </div>}
      {step === 'goal' && <div className="onboarding-content">
        <p className="onboarding-kicker">CHAPTER 03 · SET YOUR PACE</p><h1 id="onboarding-title">Choose a daily goal</h1>
        <p className="onboarding-copy">Start with a goal that fits your life. You can change it whenever you need.</p>
        <div className="goal-dial"><strong>{hours.toFixed(1)}<span> h / day</span></strong><input type="range" min="0.5" max="16" step="0.5" value={hours} aria-label="Daily study goal in hours" onChange={e => changeHours(e.target.value)} /></div>
        <label className="onboarding-label" htmlFor="goal-hours">Or enter hours (0.5–16, in half-hour steps)</label><input id="goal-hours" type="number" min="0.5" max="16" step="0.5" value={goalDraft} onChange={e => { setGoalDraft(e.target.value); setError(''); }} onBlur={commitGoalDraft} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commitGoalDraft(); } }} />
        {error && <p className="err" role="alert">{error}</p>}
        <p className="muted">Your goal is stored as {Math.round(hours * 60)} minutes. Historical days with no saved goal remain unclassified rather than being assigned a made-up target.</p>
        <button type="button" className="onboarding-next onboarding-finish" onClick={finish}>Enter the observatory <span aria-hidden="true">→</span></button>
      </div>}
      {line && <CaptionWindow key={line.id} text={line.text} speaker="THE ARCHIVIST" durationMs={line.durationMs} variant="speech" className="onboarding-caption" />}
    </section>
  </div>;
}
