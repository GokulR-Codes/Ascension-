'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { motivationFor } from '@/lib/motivation';
import { useApp } from '../AppProvider';

export default function Nudges() {
  const { data } = useApp();
  const nudges = useMemo(() => motivationFor(data, Date.now(), 3), [data]);
  if (!nudges.length) return null;
  return (
    <section aria-label="Suggestions" className="nudges">
      {nudges.map(n => (
        <div key={n.id} className={`nudge ${n.tone}`} data-nudge={n.id}>
          <div><strong>{n.title}</strong><div className="muted">{n.text}</div></div>
          {n.href && <Link className="btnlink" href={n.href}>{n.cta ?? 'Open'}</Link>}
        </div>
      ))}
    </section>
  );
}
