'use client';
// First-run invitation (only until the tour is finished, skipped or dismissed). Never blocks the dashboard.
import { useApp } from '../AppProvider';
import { Icon } from '../components/Icons';
import { useTour } from './tourContext';

export default function TourInvite() {
  const { data, update } = useApp(); const tour = useTour();
  if (data.settings.tourDone) return null;
  return (
    <aside className="invite" aria-label="World tour invitation">
      <span className="invite-ico" aria-hidden="true">{Icon.gate(22)}</span>
      <div><strong>New here?</strong><div className="muted">A one-minute tour of gates, ranks and your shadow army.</div></div>
      <div className="row"><button className="sm" onClick={() => tour.start()}>Start the tour</button><button className="ghost sm" onClick={() => update(d => ({ ...d, settings: { ...d.settings, tourDone: true } }))}>Not now</button></div>
    </aside>
  );
}
