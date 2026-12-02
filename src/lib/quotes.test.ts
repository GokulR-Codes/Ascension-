import { describe, it, expect } from 'vitest';
import { QUOTES, QUOTE_CATEGORIES, quoteCategory, quotesForCategory, shuffleQuote, quoteOfDay, nextQuote, toggleFavorite, isFavorite, favoriteQuotes, quoteById } from './quotes';
import { defaultSettings, parseSettings } from './settings';

describe('quote library', () => {
  it('has unique ids, non-empty text and authors', () => {
    expect(new Set(QUOTES.map(q => q.id)).size).toBe(QUOTES.length);
    expect(QUOTES.length).toBeGreaterThanOrEqual(30);
    for (const q of QUOTES) { expect(q.text.length).toBeGreaterThan(10); expect(q.text.length).toBeLessThan(200); expect(q.author.length).toBeGreaterThan(1); }
  });
  it('keeps the original library and adds 60 unique categorized originals', () => {
    expect(QUOTES).toHaveLength(97);
    const added = QUOTES.filter(q => Number(q.id.slice(1)) >= 41); expect(added).toHaveLength(60);
    expect(new Set(added.map(q => q.id)).size).toBe(60);
    expect(added.every(q => q.author === 'The Archive' && q.category && QUOTE_CATEGORIES.includes(q.category))).toBe(true);
    for (const category of QUOTE_CATEGORIES) expect(quotesForCategory(category).some(q => quoteCategory(q) === category)).toBe(true);
    expect(quotesForCategory('All')).toHaveLength(97);
  });
  it('shuffle excludes the current quote and handles edge cases', () => {
    expect(shuffleQuote(QUOTES.slice(0, 3), QUOTES[0].id, () => 0)?.id).toBe(QUOTES[1].id);
    expect(shuffleQuote([QUOTES[0]], QUOTES[0].id)?.id).toBe(QUOTES[0].id);
    expect(shuffleQuote([], 'none')).toBeUndefined();
  });
  it('quote of the day is stable for a day and varies across days', () => {
    expect(quoteOfDay('2026-03-10')).toBe(quoteOfDay('2026-03-10'));
    const seen = new Set(Array.from({ length: 30 }, (_, i) => quoteOfDay(`2026-04-${String(i + 1).padStart(2, '0')}`).id));
    expect(seen.size).toBeGreaterThan(10);
  });
  it('nextQuote steps and wraps in both directions', () => {
    expect(nextQuote(QUOTES[0].id).id).toBe(QUOTES[1].id);
    expect(nextQuote(QUOTES[QUOTES.length - 1].id).id).toBe(QUOTES[0].id);
    expect(nextQuote(QUOTES[0].id, -1).id).toBe(QUOTES[QUOTES.length - 1].id);
    expect(nextQuote('missing').id).toBe(QUOTES[1].id);
  });
  it('favourites toggle, ignore unknown ids and survive settings parsing', () => {
    let s = defaultSettings(); const id = QUOTES[3].id;
    s = toggleFavorite(s, id); expect(isFavorite(s, id)).toBe(true); expect(favoriteQuotes(s).map(q => q.id)).toEqual([id]);
    expect(toggleFavorite(s, 'nope')).toBe(s);
    expect(parseSettings(JSON.parse(JSON.stringify(s))).favoriteQuotes).toEqual([id]);
    s = toggleFavorite(s, id); expect(isFavorite(s, id)).toBe(false);
    expect(quoteById(id)).toBe(QUOTES[3]);
  });
  it('favouriteQuotes drops ids that no longer exist', () => { expect(favoriteQuotes({ ...defaultSettings(), favoriteQuotes: ['gone', QUOTES[0].id] })).toHaveLength(1); });
});
