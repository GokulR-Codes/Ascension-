'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';

/** One-shot viewport reveal. All cards share one observer; content is visible until enhancement, and reduced-motion stays fully visible. */
type RevealHandler = (visible: boolean) => void;
let sharedObserver: IntersectionObserver | undefined;
const handlers = new WeakMap<Element, RevealHandler>();
function observeReveal(node: Element, handler: RevealHandler) {
  if (!sharedObserver) sharedObserver = new IntersectionObserver(entries => {
    for (const entry of entries) handlers.get(entry.target)?.(Boolean(entry.isIntersecting));
  }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
  handlers.set(node, handler); sharedObserver.observe(node);
  return () => { sharedObserver?.unobserve(node); handlers.delete(node); };
}
export default function ScrollReveal({ children, className = '', as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article' }) {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(true);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduced = document.documentElement.dataset.motion === 'reduce' ||
      (document.documentElement.dataset.motion !== 'full' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reduced || !('IntersectionObserver' in window)) { setShown(true); setInView(true); return; }
    setShown(false);
    return observeReveal(node, visible => {
      setInView(visible);
      if (visible) setShown(true);
    });
  }, []);
  const props = { ref: (node: HTMLElement | null) => { ref.current = node; }, className: `scroll-reveal${shown ? ' is-visible' : ''}${className ? ` ${className}` : ''}`, 'data-reveal': shown ? 'visible' : 'pending' };
  if (as === 'section') return <section {...props}>{children}</section>;
  if (as === 'article') return <article {...props}>{children}</article>;
  return <div {...props}>{children}</div>;
}
