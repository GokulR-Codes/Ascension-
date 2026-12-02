'use client';
// Focus ritual extras: the runic focus ring (around the real timer), focus-mode toggle, and optional generated ambience.
import { useEffect, useRef, useState } from 'react';
import { AmbientHandle, FOCUS_RING_MIN, focusRing, startAmbient } from '@/lib/ambient';
import { Icon } from '../components/Icons';
import { useApp } from '../AppProvider';

export function FocusRing({ activeMs, children }: { activeMs: number; children: React.ReactNode }) {
  const r = focusRing(activeMs); const R = 118; const ticks = Array.from({ length: FOCUS_RING_MIN }, (_, i) => i);
  return (
    <div className="ritual" data-bonus={r.bonusReached ? 'yes' : 'no'}>
      <svg className="ritual-svg" viewBox="-140 -140 280 280" aria-hidden="true" focusable="false">
        <g className="rit-rune" fill="none" stroke="var(--rk)" strokeWidth="1"><circle r="136" opacity=".35" strokeDasharray="2 8" /><circle r="100" opacity=".25" /><path d="M0-100 87 50H-87Z" opacity=".2" /><path d="M0 100-87-50H87Z" opacity=".2" /></g>
        <circle r={R} fill="none" stroke="var(--line-2)" strokeWidth="2" />
        {ticks.map(i => <line key={i} x1="0" y1={-R + 9} x2="0" y2={-R - 9} transform={`rotate(${(i / FOCUS_RING_MIN) * 360})`} className={i < r.lit ? 'tick lit' : 'tick'} strokeWidth="3.2" strokeLinecap="round" />)}
      </svg>
      <div className="ritual-mid">{children}</div>
    </div>
  );
}
/** Hides the chrome and everything but the session while on. Esc or the button leaves it. Never traps focus and never changes data. */
export function useFocusMode() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return; const d = document.documentElement; d.dataset.focusmode = 'on';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOn(false); }; document.addEventListener('keydown', key);
    return () => { delete d.dataset.focusmode; document.removeEventListener('keydown', key); };
  }, [on]);
  return [on, setOn] as const;
}
export function FocusModeButton({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <button className="ghost sm" aria-pressed={on} onClick={() => set(!on)}>{Icon.expand(16)}{on ? 'Leave focus mode' : 'Focus mode'}</button>;
}
export function AmbientToggle() {
  const { data } = useApp(); const vol = data.settings.audio.muted ? 0 : data.settings.audio.master * data.settings.sound.volume; const allowed = data.settings.audio.music; const h = useRef<AmbientHandle | null>(null); const [on, setOn] = useState(false); const [fail, setFail] = useState(false);
  useEffect(() => () => { h.current?.stop(); h.current = null; }, []);
  useEffect(() => { h.current?.setVolume(vol); }, [vol]);
  const toggle = () => { if (!allowed && !on) return; if (on) { h.current?.stop(); h.current = null; setOn(false); return; } const x = startAmbient(vol); if (!x) { setFail(true); return; } h.current = x; setOn(true); setFail(false); };
  return <span className="row" style={{ alignItems: 'center' }}><button className="ghost sm" aria-pressed={on} disabled={!allowed && !on} onClick={toggle}>{on ? Icon.sound(16) : Icon.mute(16)}Ambient sound {on ? 'on' : 'off'}</button>{fail && <span className="muted">Audio is not available in this browser.</span>}{!allowed && <span className="muted">Ambient sound is turned off in Settings.</span>}</span>;
}
