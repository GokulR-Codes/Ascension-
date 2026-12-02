'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import { pauseSession, resumeSession, sessionStatus } from '@/lib/timer';
import { useApp } from '../AppProvider';

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
export default function KeyboardShortcuts() {
  const [open, setOpen] = useState(false); const router = useRouter(); const { data, update, toast } = useApp();
  const box = useRef<HTMLDivElement>(null); const closer = useRef<HTMLButtonElement>(null); const restore = useRef<HTMLElement | null>(null);
  const show = (target?: HTMLElement) => { restore.current = target ?? document.activeElement as HTMLElement; setOpen(true); };
  const hide = () => { setOpen(false); window.setTimeout(() => restore.current?.focus(), 0); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName ?? '') || document.querySelector('[role="dialog"]')) return;
      if (e.key === '?') { e.preventDefault(); show(); return; }
      if (e.key.toLowerCase() === 'q') { e.preventDefault(); router.push('/quests'); return; }
      if (e.key.toLowerCase() === 'm') {
        e.preventDefault(); update(d => ({ ...d, settings: { ...d.settings, audio: { ...d.settings.audio, muted: !d.settings.audio.muted } } }));
        toast(data.settings.audio.muted ? 'Effects and music unmuted. Voice-over remains on.' : 'Effects and music muted. Voice-over remains on.'); return;
      }
      if (e.code === 'Space' && !t?.closest('button,a,[role="button"]')) {
        e.preventDefault();
        if (!data.timer.active) { router.push('/study#start'); return; }
        update(d => ({ ...d, timer: d.timer.active && sessionStatus(d.timer.active) === 'paused' ? resumeSession(d.timer) : pauseSession(d.timer) }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data.settings.audio.muted, data.timer.active, router, toast, update]);

  useEffect(() => {
    if (!open) return;
    const root = document.getElementById('app-root'); root?.setAttribute('inert', ''); closer.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
      if (e.key !== 'Tab') return;
      const f = Array.from(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      if (!f.length) { e.preventDefault(); return; }
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); root?.removeAttribute('inert'); };
  }, [open]);

  return <>
    <button type="button" className="shortcut-help-trigger" aria-label="Keyboard shortcuts" aria-keyshortcuts="?" title="Keyboard shortcuts (?)" onClick={e => show(e.currentTarget)}><span aria-hidden="true">?</span></button>
    {open && createPortal(<div className="shortcuts-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) hide(); }}>
      <section className="shortcuts-dialog" ref={box} role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
        <div className="row between"><div><p className="kicker">FIELD GUIDE · QUICK CONTROLS</p><h2 id="shortcuts-title">Keyboard shortcuts</h2></div><button ref={closer} type="button" className="ghost" onClick={hide} aria-label="Close keyboard shortcuts">Close</button></div>
        <dl className="shortcut-list">
          <div><dt><kbd>Space</kbd></dt><dd>Start focus (opens Study) or pause/resume the active session.</dd></div>
          <div><dt><kbd>Q</kbd></dt><dd>Open Missions.</dd></div>
          <div><dt><kbd>M</kbd></dt><dd>Mute/unmute effects and music; mandatory voice-over remains on.</dd></div>
          <div><dt><kbd>?</kbd></dt><dd>Open this guide.</dd></div>
        </dl>
        <p className="muted">Shortcuts pause while a dialog is open or when you are typing in a field.</p>
      </section>
    </div>, document.body)}
  </>;
}
