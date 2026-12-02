// ASCENSION icon language: one consistent stroke set (1.8 px, round caps, 24-unit grid) with custom runic details for gates, mana, ranks and sigils.
// All icons are decorative (aria-hidden); the surrounding text always names the thing. They stay legible from 16 to 32 px (no hairlines under 1.5 units).
import type { ReactElement, ReactNode } from 'react';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Svg = ({ children, size = 22, className = 'ico', vb = 24 }: { children: ReactNode; size?: number; className?: string; vb?: number }) =>
  <svg className={className} viewBox={`0 0 ${vb} ${vb}`} width={size} height={size} aria-hidden="true" focusable="false" {...P}>{children}</svg>;

/** Navigation icons keyed by route. */
export const ICONS: Record<string, ReactElement> = {
  '/': <Svg><path d="M5 20V9.5C5 6 8 3.5 12 3.5s7 2.5 7 6V20" /><path d="M9 20v-8.5c0-1.7 1.3-3 3-3s3 1.3 3 3V20" /><path d="M3 20h18" /></Svg>,
  '/study': <Svg><circle cx="12" cy="12.5" r="7.5" /><path d="M12 8.5v4l2.6 1.6" /><path d="M9.5 3h5M12 3v2" /></Svg>,
  '/quests': <Svg><path d="M6 19 18 7" /><path d="m15 4.5 4.5-.5-.5 4.5" /><path d="m5 19 3-.5M5 19l.5-3" /><path d="m3.5 16.5 4 4" /></Svg>,
  '/activity': <Svg><path d="M4 5h16M4 10h16M4 15h10" /><path d="M16.5 17.5 19 20l2-3.5" /></Svg>,
  '/progress': <Svg><path d="M4 20V4" /><path d="M4 20h16" /><path d="m7.5 15 3.5-4 3 2.5 5-6.5" /></Svg>,
  '/achievements': <Svg><path d="M12 3.5 19 7v5.5c0 4-3 6.7-7 8-4-1.3-7-4-7-8V7l7-3.5Z" /><path d="m9 12.2 2.2 2.2L15.3 10" /></Svg>,
  '/inbox': <Svg><path d="M5 16.5V11a7 7 0 0 1 14 0v5.5l1.5 2h-17L5 16.5Z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></Svg>,
  '/settings': <Svg><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></Svg>,
};
export const Icon = {
  gate: (s = 22) => <Svg size={s}><path d="M5 21V10a7 7 0 0 1 14 0v11" /><path d="M9 21V10.5a3 3 0 0 1 6 0V21" /><path d="M3 21h18" /><path d="M12 3v2" /></Svg>,
  mana: (s = 22) => <Svg size={s}><path d="M12 3c3.5 4 5.5 6.5 5.5 10a5.5 5.5 0 0 1-11 0C6.5 9.5 8.5 7 12 3Z" /><path d="M12 11.5c1.3 1.5 2 2.5 2 3.7a2 2 0 0 1-4 0c0-1.2.7-2.2 2-3.7Z" /></Svg>,
  flame: (s = 22) => <Svg size={s}><path d="M12 3c.5 3-3.5 5-3.5 9a3.5 3.5 0 0 0 7 0c0-1.5-.6-2.6-1.2-3.6C14 10 13 9 12 3Z" /><path d="M8 17.5a5 5 0 0 0 8 0" /></Svg>,
  plus: (s = 22) => <Svg size={s}><path d="M12 5v14M5 12h14" /></Svg>,
  play: (s = 22) => <Svg size={s}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" /></Svg>,
  pause: (s = 22) => <Svg size={s}><path d="M9 6v12M15 6v12" /></Svg>,
  check: (s = 22) => <Svg size={s}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>,
  warn: (s = 22) => <Svg size={s}><path d="M12 4 21 19.5H3L12 4Z" /><path d="M12 10v4.5M12 17.2v.1" /></Svg>,
  info: (s = 22) => <Svg size={s}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8v.1" /></Svg>,
  lock: (s = 22) => <Svg size={s}><rect x="5.5" y="10.5" width="13" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></Svg>,
  skip: (s = 22) => <Svg size={s}><path d="M6 6v12M10 6.5v11l8-5.5-8-5.5Z" /></Svg>,
  replay: (s = 22) => <Svg size={s}><path d="M4 12a8 8 0 1 0 2.6-5.9" /><path d="M4 4.5v4h4" /></Svg>,
  sound: (s = 22) => <Svg size={s}><path d="M5 9.5v5h3.5L13 18V6L8.5 9.5H5Z" /><path d="M16 9a4 4 0 0 1 0 6" /></Svg>,
  mute: (s = 22) => <Svg size={s}><path d="M5 9.5v5h3.5L13 18V6L8.5 9.5H5Z" /><path d="m16 9.5 4 5M20 9.5l-4 5" /></Svg>,
  expand: (s = 22) => <Svg size={s}><path d="M5 9V5h4M19 9V5h-4M5 15v4h4M19 15v4h-4" /></Svg>,
  close: (s = 22) => <Svg size={s}><path d="M6 6l12 12M18 6 6 18" /></Svg>,
};

/** Rank emblem: a hexagonal seal that grows more ornate with rank. Colour comes from the surrounding --rk. */
const RANK_ORDER = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
export function RankEmblem({ rank, size = 44 }: { rank: string; size?: number }) {
  const i = Math.max(0, RANK_ORDER.indexOf(rank));
  return (
    <svg className="emblem" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {i >= 7 && <circle cx="24" cy="24" r="22" strokeDasharray="2 4" opacity=".7" />}
      {i >= 4 && <><path d="M7 21 2.5 15M7 27 2 31M41 21l4.5-6M41 27l5 4" opacity=".85" /></>}
      {i >= 6 && <path d="M24 1.5 27 5h-6l3-3.5Z" fill="currentColor" stroke="none" />}
      <path d="M24 4.5 40 13.8v20.4L24 43.5 8 34.2V13.8L24 4.5Z" fill="currentColor" fillOpacity=".12" />
      {i >= 2 && <path d="M24 9.5 35.5 16v16L24 38.5 12.5 32V16L24 9.5Z" opacity=".55" />}
      <text x="24" y="29.5" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize={rank.length > 1 ? 15 : 19} fontWeight="700" fill="currentColor" stroke="none">{rank}</text>
    </svg>
  );
}
/** Mission difficulty seals: five distinct shapes (not colour alone). */
export function DifficultySeal({ d, size = 30 }: { d: string; size?: number }) {
  const sh: Record<string, ReactElement> = {
    EASY: <circle cx="12" cy="12" r="7.5" />,
    NORMAL: <path d="M12 3.5 20.5 12 12 20.5 3.5 12 12 3.5Z" />,
    HARD: <path d="M12 3.5 19.5 7.8v8.4L12 20.5l-7.5-4.3V7.8L12 3.5Z" />,
    ELITE: <><path d="M12 3 14.6 8.6l6 .8-4.4 4.2 1.1 6L12 16.7 6.7 19.6l1.1-6L3.4 9.4l6-.8L12 3Z" /></>,
    LEGENDARY: <><circle cx="12" cy="12" r="9" /><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18" opacity=".7" /><circle cx="12" cy="12" r="3" fill="currentColor" /></>,
  };
  const tick = ['EASY', 'NORMAL', 'HARD', 'ELITE', 'LEGENDARY'].indexOf(d) + 1;
  return <Svg size={size} className="seal">{sh[d] ?? sh.NORMAL}{tick > 0 && <path d={`M${12 - tick * 1.1} 12h${tick * 2.2}`} opacity={d === 'LEGENDARY' ? 0 : 0.9} />}</Svg>;
}
/** Achievement tier sigils: shape + material differ per tier. */
export function TierSigil({ tier, size = 34 }: { tier: string; size?: number }) {
  const sh: Record<string, ReactElement> = {
    bronze: <path d="M12 4 20 18H4L12 4Z" />,
    silver: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /></>,
    gold: <path d="M12 3 19.5 6v6c0 4.3-3.2 7.2-7.5 9-4.3-1.8-7.5-4.7-7.5-9V6L12 3Z" />,
    platinum: <><path d="M12 2.5 15 9l7 .8-5.2 4.7 1.6 7L12 17.8 5.6 21.5l1.6-7L2 9.8 9 9l3-6.5Z" /><path d="M12 8.5v6" opacity=".7" /></>,
  };
  return <Svg size={size} className="sigil">{sh[tier] ?? sh.bronze}</Svg>;
}
/** Achievement category glyphs used inside the sigil. */
export function CategoryGlyph({ cat, size = 18 }: { cat: string; size?: number }) {
  const g: Record<string, ReactElement> = {
    study: <><circle cx="12" cy="12.5" r="6.5" /><path d="M12 9v3.8l2.2 1.4" /></>,
    quests: <><path d="M6 19 18 7" /><path d="m15 4.5 4.5-.5-.5 4.5" /></>,
    consistency: <><path d="M4 18h3l2-8 3 12 3-10 2 6h3" /></>,
    growth: <><path d="M5 19 12 5l7 14" /><path d="M8.5 13.5h7" /></>,
    explorer: <><circle cx="12" cy="12" r="8" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>,
  };
  return <Svg size={size}>{g[cat] ?? g.study}</Svg>;
}
