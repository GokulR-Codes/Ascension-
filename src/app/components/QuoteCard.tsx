'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import * as m from 'motion/react-m';
import { dayKey } from '@/lib/dates';
import { isFavorite, nextQuote, quoteCategory, quoteOfDay, toggleFavorite } from '@/lib/quotes';
import { useApp } from '../AppProvider';
export default function QuoteCard() {
  const { data, update } = useApp(); const today = dayKey(Date.now());
  const base = useMemo(() => quoteOfDay(today), [today]); const [shift, setShift] = useState(0);
  const q = shift ? nextQuote(base.id, shift) : base; const fav = isFavorite(data.settings, q.id);
  return <section className="card quote" aria-label="Quote of the day" data-guide="quotes">
    <p className="kicker">QUOTE OF THE DAY · {quoteCategory(q).toUpperCase()}</p>
    <m.blockquote key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <p data-quote={q.id}>&ldquo;{q.text}&rdquo;</p><footer className="muted">— {q.author}</footer>
    </m.blockquote>
    <div className="row"><button className="ghost" aria-pressed={fav} onClick={() => update(d => ({ ...d, settings: toggleFavorite(d.settings, q.id) }))}>{fav ? '★ Saved' : '☆ Save'}</button>
      <button className="ghost" onClick={() => setShift(s => s + 1)}>Another</button><Link className="ghost quote-archive-link" href="/quotes">Open the archive ↗</Link></div>
  </section>;
}
