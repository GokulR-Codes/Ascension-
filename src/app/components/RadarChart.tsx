// Attribute radar: purely visual summary (aria-hidden); the same numbers are always listed as text next to it.
import type { AttributeLevel } from '@/lib/attributes';

export default function RadarChart({ levels, size = 220 }: { levels: AttributeLevel[]; size?: number }) {
  const n = levels.length; const c = size / 2; const R = size / 2 - 34;
  const top = Math.max(5, ...levels.map(l => l.level + 1)); const val = (l: AttributeLevel) => Math.min(1, (l.level - 1 + l.pct / 100) / (top - 1));
  const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [c + Math.cos(a) * r, c + Math.sin(a) * r] as const; };
  const ring = (k: number) => levels.map((_, i) => pt(i, R * k).join(',')).join(' ');
  const shape = levels.map((l, i) => pt(i, Math.max(0.06, val(l)) * R).join(',')).join(' ');
  return (
    <svg className="radar" viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size }} aria-hidden="true" focusable="false">
      {[0.25, 0.5, 0.75, 1].map(k => <polygon key={k} points={ring(k)} fill="none" stroke="var(--line-2)" strokeWidth="1" />)}
      {levels.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />; })}
      <polygon className="radar-shape" points={shape} fill="var(--rk-soft)" stroke="var(--rk)" strokeWidth="2" strokeLinejoin="round" />
      {levels.map((l, i) => { const [x, y] = pt(i, Math.max(0.06, val(l)) * R); const [lx, ly] = pt(i, R + 16); return <g key={l.id}><circle cx={x} cy={y} r="3.5" fill="var(--rk)" /><text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="10.5" fill="var(--text-2)" fontWeight="600">{l.name}</text></g>; })}
    </svg>
  );
}
