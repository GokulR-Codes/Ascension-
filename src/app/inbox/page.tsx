'use client';
import { useMemo, useState } from 'react';
import { NOTICE_KINDS, NoticeKind } from '@/lib/settings';
import { clearRead, deleteNotices, filterNotices, groupByDay, setRead, unreadCount } from '@/lib/inbox';
import { parseDayKey } from '@/lib/dates';
import Link from 'next/link';
import { useApp } from '../AppProvider';
import PageHead from '../components/PageHead';

const KIND_DEST: Partial<Record<NoticeKind, { href: string; label: string }>> = { quest: { href: '/quests', label: 'Open missions' }, achievement: { href: '/achievements', label: 'Open archive' }, level: { href: '/', label: 'Open dashboard' }, rank: { href: '/', label: 'Open dashboard' }, streak: { href: '/progress', label: 'Open record' }, xp: { href: '/progress/analytics', label: 'See analytics' }, backup: { href: '/settings', label: 'Open settings' } };
const KIND_LABEL: Record<NoticeKind, string> = { xp: 'XP', level: 'Level', rank: 'Rank', achievement: 'Achievement', streak: 'Streak', quest: 'Quest', backup: 'Backup', system: 'System' };
export default function InboxPage() {
  const { data, update } = useApp();
  const [kind, setKind] = useState<NoticeKind | 'all'>('all'); const [unreadOnly, setUnreadOnly] = useState(false);
  const unread = unreadCount(data.notices);
  const shown = useMemo(() => groupByDay(filterNotices(data.notices, kind, unreadOnly)), [data.notices, kind, unreadOnly]);
  const present = NOTICE_KINDS.filter(k => data.notices.some(n => n.kind === k));
  const readCount = data.notices.length - unread;
  return (
    <>
      <PageHead kicker="System log" title="Inbox">Everything the system recorded: level-ups, rank-ups, achievements, streaks and backups.</PageHead>
      <section className="card" aria-label="Inbox">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Inbox <span className="muted" data-inbox="unread">{unread} unread</span></h2>
          <div className="row">
            <button className="ghost" disabled={unread === 0} onClick={() => update(d => setRead(d, 'all', true))}>Mark all read</button>
            <button className="ghost" disabled={readCount === 0} onClick={() => { if (confirm(`Delete ${readCount} read notification${readCount === 1 ? '' : 's'}?`)) update(d => clearRead(d)); }}>Clear read</button>
          </div>
        </div>
        <p className="muted">Level-ups, rank-ups, achievements and streak milestones are always recorded here, even when pop-ups are muted in Settings.</p>
        <div className="row" role="group" aria-label="Filter notifications">
          <div className="seg">
            <button className={kind === 'all' ? 'on' : ''} aria-pressed={kind === 'all'} onClick={() => setKind('all')}>All</button>
            {present.map(k => <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
          </div>
          <label className="check"><input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} /> Unread only</label>
        </div>
      </section>
      {data.notices.length === 0 && <section className="card"><p className="muted" data-empty="inbox">Nothing here yet. Gain a level, unlock an achievement or reach a streak milestone and it is recorded here.</p></section>}
      {data.notices.length > 0 && shown.length === 0 && <section className="card"><p className="muted">No notifications match this filter.</p></section>}
      {shown.map(g => (
        <section className="card" key={g.day} aria-label={g.day}>
          <h2>{parseDayKey(g.day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
          {g.items.map(n => (
            <div key={n.id} className={`quest notice${n.read ? '' : ' unread'}`} data-notice={n.kind} data-read={n.read}>
              <div><div className="t">{!n.read && <span className="dot" aria-label="Unread" />}{n.text}</div><span className="muted">{KIND_LABEL[n.kind]} · {new Date(n.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
              <div className="row">
                {KIND_DEST[n.kind] && <Link className="btnlink ghost sm" href={KIND_DEST[n.kind]!.href} aria-label={`${KIND_DEST[n.kind]!.label}: ${n.text}`}>{KIND_DEST[n.kind]!.label}</Link>}
                <button className="ghost" onClick={() => update(d => setRead(d, [n.id], !n.read))}>{n.read ? 'Mark unread' : 'Mark read'}</button>
                <button className="ghost" aria-label={`Delete notification: ${n.text}`} onClick={() => update(d => deleteNotices(d, [n.id]))}>Delete</button>
              </div>
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
