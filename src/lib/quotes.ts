// Quote library. Short sayings by historical authors (all long out of copyright); the English wording is a concise rendering, not a citation.
// Favourites are stored as quote ids in settings.favoriteQuotes.
import type { Settings } from './settings';
import { cyrb53 } from './hash';

export const QUOTE_CATEGORIES = ['Time', 'Focus', 'Cosmos', 'Mind', 'Future'] as const;
export type QuoteCategory = typeof QUOTE_CATEGORIES[number];
export interface Quote { id: string; text: string; author: string; category?: QuoteCategory }
export const QUOTES: Quote[] = [
  { id: 'q01', text: 'We suffer more often in imagination than in reality.', author: 'Seneca' },
  { id: 'q02', text: 'It is not that we have a short time to live, but that we waste much of it.', author: 'Seneca' },
  { id: 'q03', text: 'While we wait for life, life passes.', author: 'Seneca' },
  { id: 'q04', text: 'Luck is what happens when preparation meets opportunity.', author: 'Seneca' },
  { id: 'q05', text: 'You have power over your mind, not outside events. Realize this and you will find strength.', author: 'Marcus Aurelius' },
  { id: 'q06', text: 'The impediment to action advances action. What stands in the way becomes the way.', author: 'Marcus Aurelius' },
  { id: 'q07', text: 'Waste no more time arguing what a good person should be. Be one.', author: 'Marcus Aurelius' },
  { id: 'q08', text: 'If it is not right, do not do it. If it is not true, do not say it.', author: 'Marcus Aurelius' },
  { id: 'q09', text: 'First say to yourself what you would be, and then do what you have to do.', author: 'Epictetus' },
  { id: 'q10', text: 'No person is free who is not master of themselves.', author: 'Epictetus' },
  { id: 'q11', text: 'It is not what happens to you, but how you react to it that matters.', author: 'Epictetus' },
  { id: 'q13', text: 'The roots of education are bitter, but the fruit is sweet.', author: 'Aristotle' },
  { id: 'q14', text: 'Well begun is half done.', author: 'Aristotle' },
  { id: 'q15', text: 'It does not matter how slowly you go, as long as you do not stop.', author: 'Confucius' },
  { id: 'q16', text: 'The man who moves a mountain begins by carrying away small stones.', author: 'Confucius' },
  { id: 'q17', text: 'Real knowledge is to know the extent of one’s ignorance.', author: 'Confucius' },
  { id: 'q18', text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu' },
  { id: 'q19', text: 'He who conquers himself is the mightiest warrior.', author: 'Lao Tzu' },
  { id: 'q20', text: 'Those who know others are wise; those who know themselves are enlightened.', author: 'Lao Tzu' },
  { id: 'q21', text: 'What we think, we become.', author: 'Buddha (attributed)' },
  { id: 'q22', text: 'Drop by drop is the water pot filled.', author: 'Buddha (attributed)' },
  { id: 'q24', text: 'The best way out is always through.', author: 'Robert Frost' },
  { id: 'q25', text: 'Nothing great was ever achieved without enthusiasm.', author: 'Ralph Waldo Emerson' },
  { id: 'q26', text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt (attributed)' },
  { id: 'q27', text: 'Lost time is never found again.', author: 'Benjamin Franklin' },
  { id: 'q28', text: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
  { id: 'q29', text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { id: 'q30', text: 'Never put off till tomorrow what you can do today.', author: 'Lord Chesterfield' },
  { id: 'q31', text: 'Knowing is not enough; we must apply. Willing is not enough; we must do.', author: 'Johann Wolfgang von Goethe' },
  { id: 'q32', text: 'Whatever you can do, or dream you can, begin it. Boldness has genius, power and magic in it.', author: 'Goethe (attributed)' },
  { id: 'q33', text: 'Great works are performed not by strength but by perseverance.', author: 'Samuel Johnson' },
  { id: 'q34', text: 'The future depends on what you do today.', author: 'Mahatma Gandhi (attributed)' },
  { id: 'q36', text: 'Fall seven times, stand up eight.', author: 'Japanese proverb' },
  { id: 'q37', text: 'The expert in anything was once a beginner.', author: 'Proverb' },
  { id: 'q38', text: 'Small steps, taken daily, cross great distances.', author: 'Proverb' },
  { id: 'q39', text: 'Discipline is choosing between what you want now and what you want most.', author: 'Proverb' },
  { id: 'q40', text: 'To improve is to change; to be perfect is to change often.', author: 'Winston Churchill' },
  { id: 'q41', text: 'A minute is a small chamber; decide what deserves to live inside it.', author: 'The Archive', category: 'Time' },
  { id: 'q42', text: 'The clock does not ask for speed. It asks what you chose to protect.', author: 'The Archive', category: 'Time' },
  { id: 'q43', text: 'Every finished page is a signal sent forward through the hours.', author: 'The Archive', category: 'Time' },
  { id: 'q44', text: 'The future borrows its shape from the attention you spend today.', author: 'The Archive', category: 'Time' },
  { id: 'q45', text: 'A quiet hour can outshine a loud ambition.', author: 'The Archive', category: 'Time' },
  { id: 'q46', text: 'Time becomes momentum when intention gives it direction.', author: 'The Archive', category: 'Time' },
  { id: 'q47', text: 'Do not race the day; leave it evidence that you were here.', author: 'The Archive', category: 'Time' },
  { id: 'q48', text: 'One honest interval can reopen a path that felt sealed.', author: 'The Archive', category: 'Time' },
  { id: 'q49', text: 'The hour you begin is more powerful than the hour you planned.', author: 'The Archive', category: 'Time' },
  { id: 'q50', text: 'A schedule is a map, not a verdict on the traveler.', author: 'The Archive', category: 'Time' },
  { id: 'q51', text: 'Let the next ten minutes be a door, not a deadline.', author: 'The Archive', category: 'Time' },
  { id: 'q52', text: 'Even a slow orbit returns you to the light.', author: 'The Archive', category: 'Time' },
  { id: 'q53', text: 'Attention is a blade: the work is learning where to point it.', author: 'The Archive', category: 'Focus' },
  { id: 'q54', text: 'Close one portal; the world behind it becomes visible.', author: 'The Archive', category: 'Focus' },
  { id: 'q55', text: 'The quietest room is the one you build inside your choice.', author: 'The Archive', category: 'Focus' },
  { id: 'q56', text: 'A single task, carried to its edge, changes the whole horizon.', author: 'The Archive', category: 'Focus' },
  { id: 'q57', text: 'Focus is not force; it is returning without drama.', author: 'The Archive', category: 'Focus' },
  { id: 'q58', text: 'Guard the first spark and it can illuminate the difficult middle.', author: 'The Archive', category: 'Focus' },
  { id: 'q59', text: 'Let the page be the only planet in your sky for now.', author: 'The Archive', category: 'Focus' },
  { id: 'q60', text: 'Distraction offers motion; concentration makes distance.', author: 'The Archive', category: 'Focus' },
  { id: 'q61', text: 'Choose one signal and let the static pass through.', author: 'The Archive', category: 'Focus' },
  { id: 'q62', text: 'The mind grows steady each time it comes back to the work.', author: 'The Archive', category: 'Focus' },
  { id: 'q63', text: 'Small acts of attention forge a larger kind of freedom.', author: 'The Archive', category: 'Focus' },
  { id: 'q64', text: 'Begin before certainty arrives; clarity often follows contact.', author: 'The Archive', category: 'Focus' },
  { id: 'q65', text: 'Every question is a window cut into the dark.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q66', text: 'You are stardust with a schedule; honor both scales.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q67', text: 'The universe is vast, yet this next choice is yours.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q68', text: 'A curious mind makes constellations from scattered facts.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q69', text: 'Even distant worlds are reached one calculation at a time.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q70', text: 'Wonder is the gravity that keeps learning in orbit.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q71', text: 'The night sky is a library whose shelves refuse to end.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q72', text: 'Look outward for scale, inward for direction.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q73', text: 'Knowledge is a lantern, not a border around the unknown.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q74', text: 'Every solved problem reveals a larger sky.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q75', text: 'The dark is not empty; it is full of unanswered invitations.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q76', text: 'Your next discovery may begin with a very ordinary line.', author: 'The Archive', category: 'Cosmos' },
  { id: 'q77', text: 'A thought is a visitor; you decide which ones get a room.', author: 'The Archive', category: 'Mind' },
  { id: 'q78', text: 'Patience gives difficult ideas enough space to unfold.', author: 'The Archive', category: 'Mind' },
  { id: 'q79', text: 'Rest is not retreat; it is maintenance for the explorer.', author: 'The Archive', category: 'Mind' },
  { id: 'q80', text: 'The first draft is a bridge, not a monument.', author: 'The Archive', category: 'Mind' },
  { id: 'q81', text: 'Curiosity makes a better compass than comparison.', author: 'The Archive', category: 'Mind' },
  { id: 'q82', text: 'A mistake is data with its disguise still on.', author: 'The Archive', category: 'Mind' },
  { id: 'q83', text: 'You can change direction without denying how far you came.', author: 'The Archive', category: 'Mind' },
  { id: 'q84', text: 'Confidence grows from promises kept at human scale.', author: 'The Archive', category: 'Mind' },
  { id: 'q85', text: 'Be kind to the learner who is still becoming you.', author: 'The Archive', category: 'Mind' },
  { id: 'q86', text: 'The mind remembers what the hands return to.', author: 'The Archive', category: 'Mind' },
  { id: 'q87', text: 'Progress can be quiet and still be unmistakably real.', author: 'The Archive', category: 'Mind' },
  { id: 'q88', text: 'When certainty fades, let the next useful question remain.', author: 'The Archive', category: 'Mind' },
  { id: 'q89', text: 'Build a future your present self can actually enter.', author: 'The Archive', category: 'Future' },
  { id: 'q90', text: 'Tomorrow is not a prophecy; it is material.', author: 'The Archive', category: 'Future' },
  { id: 'q91', text: 'The next version of you is assembled from repeated choices.', author: 'The Archive', category: 'Future' },
  { id: 'q92', text: 'Make something small that your future can stand on.', author: 'The Archive', category: 'Future' },
  { id: 'q93', text: 'A better system can carry you farther than a louder vow.', author: 'The Archive', category: 'Future' },
  { id: 'q94', text: 'Your path is not behind schedule; it is being made by walking.', author: 'The Archive', category: 'Future' },
  { id: 'q95', text: 'Leave tomorrow a note written in today’s effort.', author: 'The Archive', category: 'Future' },
  { id: 'q96', text: 'The future opens where practice meets imagination.', author: 'The Archive', category: 'Future' },
  { id: 'q97', text: 'A new trajectory begins with one changed coordinate.', author: 'The Archive', category: 'Future' },
  { id: 'q98', text: 'Let your ambition have roots as well as wings.', author: 'The Archive', category: 'Future' },
  { id: 'q99', text: 'The life ahead is shaped by what you return to.', author: 'The Archive', category: 'Future' },
  { id: 'q100', text: 'Keep moving; even a small course correction changes the destination.', author: 'The Archive', category: 'Future' },

];
const byId = new Map(QUOTES.map(q => [q.id, q] as const));
export const quoteById = (id: string): Quote | undefined => byId.get(id);

/** Same quote all day, a different one tomorrow; stable across devices because it depends only on the day key. */
export function quoteOfDay(day: string): Quote {
  const h = parseInt(cyrb53(`quote:${day}`).slice(-8), 16);
  return QUOTES[h % QUOTES.length];
}
/** Step through the library from a quote (used by the "Another" button). Wraps around. */
export function nextQuote(id: string, step = 1): Quote {
  const i = QUOTES.findIndex(q => q.id === id);
  return QUOTES[(((i < 0 ? 0 : i) + step) % QUOTES.length + QUOTES.length) % QUOTES.length];
}
export const isFavorite = (s: Settings, id: string) => s.favoriteQuotes.includes(id);
/** Pure toggle; unknown ids are ignored so a bad call can never grow the list. */
export function toggleFavorite(s: Settings, id: string): Settings {
  if (!byId.has(id)) return s;
  return { ...s, favoriteQuotes: s.favoriteQuotes.includes(id) ? s.favoriteQuotes.filter(x => x !== id) : [...s.favoriteQuotes, id] };
}
export const favoriteQuotes = (s: Settings): Quote[] => s.favoriteQuotes.map(quoteById).filter((q): q is Quote => !!q);


/** Categories for the pre-existing public-domain collection are inferred conservatively by theme. */
export function quoteCategory(q: Quote): QuoteCategory {
  if (q.category) return q.category;
  const text = q.text.toLowerCase();
  if (/time|hour|day|tomorrow|today|wait|short time|waste/.test(text)) return 'Time';
  if (/action|do |begin|work|achiev|persever|stop|step|enthusiasm|apply|discipline/.test(text)) return 'Focus';
  if (/future|knowledge|educat|learn|journey|mountain|world|great/.test(text)) return 'Future';
  return 'Mind';
}
export function quotesForCategory(category: QuoteCategory | 'All', source: readonly Quote[] = QUOTES): Quote[] {
  return category === 'All' ? [...source] : source.filter(q => quoteCategory(q) === category);
}
/** Pick a different quote from the supplied filtered set, wrapping gracefully for a singleton. */
export function shuffleQuote(source: readonly Quote[], currentId: string, random: () => number = Math.random): Quote | undefined {
  if (!source.length) return undefined;
  if (source.length === 1) return source[0];
  const choices = source.filter(q => q.id !== currentId);
  const n = Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)));
  return choices[n];
}
