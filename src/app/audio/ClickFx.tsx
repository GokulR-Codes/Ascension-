'use client';
// Global click feedback: a synthesized sound + ink-burst at the click position for every interactive control.
// Event delegation on `document` (capture phase), so existing handlers are untouched and dynamically created controls are covered.
import { useEffect, useRef } from 'react';
import { INTERACTIVE_SELECTOR, ElDesc, channelVolume, playSfx, sfxKindFor } from '@/lib/audio';
import { useApp } from '../AppProvider';
import { useEffectsCtx } from '../world/effectsContext';

export function describeElement(el: Element): ElDesc {
  const input = el as HTMLInputElement;
  return {
    tag: el.tagName, type: typeof input.type === 'string' ? input.type : undefined, role: el.getAttribute('role') ?? undefined,
    className: typeof el.className === 'string' ? el.className : '', text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 60),
    sfx: el.closest('[data-sfx]')?.getAttribute('data-sfx') ?? undefined,
    disabled: input.disabled === true || el.getAttribute('aria-disabled') === 'true',
    pressed: el.hasAttribute('aria-pressed') ? true : undefined, expanded: el.hasAttribute('aria-expanded') ? true : undefined,
    hasHref: el.hasAttribute('href'), inTablist: el.closest('[role=tablist]') !== null,
  };
}
const MAX_BURSTS = 8;
export default function ClickFx() {
  const { data } = useApp(); const { reduced } = useEffectsCtx();
  const st = useRef(data.settings), red = useRef(reduced); st.current = data.settings; red.current = reduced;
  useEffect(() => {
    const layer = document.createElement('div'); layer.id = 'fx-layer'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
    const onClick = (e: MouseEvent) => {
      try {
        const el = (e.target as Element | null)?.closest?.(INTERACTIVE_SELECTOR); if (!el) return;
        const kind = sfxKindFor(describeElement(el)); if (!kind) return;
        const s = st.current; const vol = channelVolume(s, 'sfx'); if (vol > 0) playSfx(kind, vol);
        if (!s.audio.clickFx || red.current || layer.childElementCount >= MAX_BURSTS) return;
        let x = e.clientX, y = e.clientY; if (e.detail === 0 || (x === 0 && y === 0)) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }   // keyboard activation: burst from the control's centre
        const b = document.createElement('span'); b.className = `ink-burst ${kind}`; b.style.left = `${Math.round(x)}px`; b.style.top = `${Math.round(y)}px`;
        b.innerHTML = '<i></i><i></i>'; layer.appendChild(b); setTimeout(() => b.remove(), 650);
      } catch { /* feedback is a nicety; never break a click */ }
    };
    document.addEventListener('click', onClick, true);
    return () => { document.removeEventListener('click', onClick, true); layer.remove(); };
  }, []);
  return null;
}
