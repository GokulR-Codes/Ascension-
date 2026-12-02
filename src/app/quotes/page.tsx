'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { QUOTES, QUOTE_CATEGORIES, QuoteCategory, favoriteQuotes, isFavorite, quoteCategory, quoteOfDay, quotesForCategory, shuffleQuote, toggleFavorite } from '@/lib/quotes';
import { dayKey } from '@/lib/dates';
import { useApp } from '../AppProvider';
import ScrollReveal from '../components/ScrollReveal';
import MotionCount from '../components/MotionCount';

export default function QuotesPage() {
  const { data, update } = useApp();
  const [category, setCategory] = useState<QuoteCategory | 'All'>('All');
  const [savedOnly, setSavedOnly] = useState(false);
  const [activeId, setActiveId] = useState(() => quoteOfDay(dayKey(Date.now())).id);
  const [notice, setNotice] = useState('');
  const saved = useMemo(() => favoriteQuotes(data.settings), [data.settings]);
  const source = savedOnly ? saved : QUOTES;
  const visible = quotesForCategory(category, source);
  const quote = visible.find(q => q.id === activeId) ?? visible[0];
  const fav = quote ? isFavorite(data.settings, quote.id) : false;
  async function copyQuote() {
    if (!quote) return;
    const text = `“${quote.text}” — ${quote.author}`;
    try { await navigator.clipboard.writeText(text); setNotice('Quote copied to clipboard.'); }
    catch { setNotice('Clipboard access is unavailable in this browser.'); }
  }
  async function shareQuote() {
    if (!quote) return;
    const text = `“${quote.text}” — ${quote.author}`;
    if (navigator.share) { try { await navigator.share({ title: 'ASCENSION · Quote archive', text }); setNotice('Quote shared.'); } catch (e) { if ((e as DOMException)?.name !== 'AbortError') setNotice('Sharing is unavailable right now.'); } }
    else await copyQuote();
  }
  function shuffle() { const q = shuffleQuote(visible, quote?.id ?? '', Math.random); if (q) setActiveId(q.id); }

  return <div className="page quote-archive" data-guide="quotes">
    <header className="page-head"><div><p className="kicker">THE ARCHIVE · WORDS FOR THE JOURNEY</p><h1>Quote archive</h1><p className="muted">A growing constellation of original lines and enduring ideas. Keep the ones that stay with you.</p></div><Link className="more" href="/">← Return to Dashboard</Link></header>
    <ScrollReveal as="section" className="quote-feature card">
      {quote ? <>
        <div className="quote-feature-top"><span className="pill">{quoteCategory(quote)}</span><span className="muted">{quote.id === quoteOfDay(dayKey(Date.now())).id ? 'Quote of the day' : 'From the archive'}</span></div>
        <blockquote key={quote.id} className="quote-archive-line"><p>“{quote.text}”</p><footer>— {quote.author}</footer></blockquote>
        <div className="row quote-actions">
          <button className="ghost" aria-pressed={fav} onClick={() => update(d => ({ ...d, settings: toggleFavorite(d.settings, quote.id) }))}>{fav ? '★ Saved' : '☆ Save quote'}</button>
          <button className="ghost" onClick={shuffle}>⤨ Shuffle</button>
          <button className="ghost" onClick={copyQuote}>Copy</button>
          <button className="ghost" onClick={shareQuote}>Share</button>
        </div>
        <p className="sr" aria-live="polite">{notice}</p>
      </> : <div className="quote-empty"><h2>No saved quotes in this category yet.</h2><p className="muted">Save a line from the archive, or switch off the saved-only filter.</p><button className="ghost" onClick={() => setSavedOnly(false)}>Browse all quotes</button></div>}
    </ScrollReveal>
    <section className="quote-tools" aria-label="Quote filters">
      <div className="quote-filter-head"><div><h2>Explore the collection</h2><p className="muted"><MotionCount value={visible.length} label={visible.length === 1 ? 'quote' : 'quotes'} /> {visible.length === 1 ? 'quote' : 'quotes'} · saved quotes stay on this device</p></div><button className={`ghost${savedOnly ? ' selected' : ''}`} aria-pressed={savedOnly} onClick={() => setSavedOnly(v => !v)}>★ {savedOnly ? 'Showing saved' : `Saved (${saved.length})`}</button></div>
      <div className="quote-chips" role="group" aria-label="Filter by theme">
        <button className={`chip${category === 'All' ? ' selected' : ''}`} aria-pressed={category === 'All'} onClick={() => setCategory('All')}>All</button>
        {QUOTE_CATEGORIES.map(c => <button key={c} className={`chip${category === c ? ' selected' : ''}`} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}
      </div>
      <div className="quote-grid" aria-label="Quotes">
        {visible.map(q => <ScrollReveal as="article" key={q.id} className="quote-tile">
          <span className="quote-tile-cat">{quoteCategory(q)}</span><blockquote><p>“{q.text}”</p><footer>— {q.author}</footer></blockquote>
          <button className="quote-tile-save" aria-label={`${isFavorite(data.settings,q.id) ? 'Remove saved quote' : 'Save quote'}: ${q.text}`} aria-pressed={isFavorite(data.settings,q.id)} onClick={() => update(d => ({ ...d, settings: toggleFavorite(d.settings, q.id) }))}>{isFavorite(data.settings,q.id) ? '★' : '☆'}</button>
        </ScrollReveal>)}
      </div>
    </section>
  </div>;
}
