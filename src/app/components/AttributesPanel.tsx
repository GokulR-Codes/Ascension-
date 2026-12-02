'use client';
// Attributes: radar (visual) + the same numbers as text rows (always available). Derived from records, never stored.
import { useMemo } from 'react';
import { ATTRIBUTES, attributeLevels } from '@/lib/attributes';
import { useApp } from '../AppProvider';
import RadarChart from './RadarChart';

export default function AttributesPanel() {
  const { data } = useApp();
  const levels = useMemo(() => attributeLevels(data, Date.now()), [data]);
  return (
    <section className="sect attrsec" aria-label="Attributes">
      <h2 className="sect-title">Attributes</h2>
      <div className="attr-layout">
        <RadarChart levels={levels} />
        <div className="attrs">
          {levels.map(a => { const def = ATTRIBUTES.find(x => x.id === a.id)!; return (
            <div className="attr" key={a.id} data-attr={a.id} title={def.how}>
              <div className="attr-head"><span className="attr-name">{a.name}</span><span className="attr-lv" data-level={a.level}>Lv {a.level}</span></div>
              <div className="bar small" role="progressbar" aria-label={`${a.name} progress`} aria-valuenow={Math.round(a.pct)} aria-valuemin={0} aria-valuemax={100}><div className="fill" style={{ width: `${a.pct}%` }} /></div>
              <div className="muted">{def.blurb} · {a.points} pts</div>
            </div>); })}
        </div>
      </div>
    </section>
  );
}
