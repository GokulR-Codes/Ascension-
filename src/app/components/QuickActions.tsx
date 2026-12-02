'use client';
// Global quick actions: one disclosure button, four destinations. Links carry a #hash the destination page focuses (see useHashFocus).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

const ACTIONS = [
  { href: '/study#start', label: 'Start a study session', hint: 'Open a gate and begin the timer' },
  { href: '/quests#new', label: 'Add a mission', hint: 'Post a new mission' },
  { href: '/activity#log', label: 'Log an activity', hint: 'Record practice or problems' },
  { href: '/inbox', label: 'Open the system log', hint: 'Notices and milestones' },
];
export default function QuickActions() {
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null); const btn = useRef<HTMLButtonElement>(null); const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key); return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="qa" ref={box}>
      <button ref={btn} className="qa-btn" aria-expanded={open} aria-controls="qa-list" onClick={() => setOpen(o => !o)}>{Icon.plus(18)}<span className="qa-lbl">Quick actions</span></button>
      {open && <ul id="qa-list" className="qa-list" aria-label="Quick actions">{ACTIONS.map(a => <li key={a.href}><Link href={a.href} onClick={() => setOpen(false)}><strong>{a.label}</strong><span className="muted">{a.hint}</span></Link></li>)}</ul>}
    </div>
  );
}
