'use client';
// Focus (and scroll to) the element a quick-action hash points at, on mount and when the hash changes while already on the page.
import { RefObject, useEffect } from 'react';
export function useHashFocus(hash: string, target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const go = () => { if (window.location.hash === hash) { const el = target.current; if (el) { el.scrollIntoView({ block: 'center', behavior: 'auto' }); el.focus({ preventScroll: true }); } } };
    const t = setTimeout(go, 60); window.addEventListener('hashchange', go); return () => { clearTimeout(t); window.removeEventListener('hashchange', go); };
  }, [hash, target]);
}
