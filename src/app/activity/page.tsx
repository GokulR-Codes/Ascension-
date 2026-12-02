'use client';
import { useRef, useState } from 'react';
import { ACTIVITY_KINDS, Activity, kindOf, activityXp, paidForKindOnDay, logActivity, updateActivity, deleteActivity, MAX_BACKDATE_DAYS } from '@/lib/activities';
import { dayKey, addDays, parseDayKey } from '@/lib/dates';
import { useApp } from '../AppProvider';
import PageHead from '../components/PageHead';
import { useHashFocus } from '../components/useHashFocus';

const unitLabel = (k: ReturnType<typeof kindOf>) => (k.unit === 'minutes' ? 'minutes' : 'count');
export default function ActivityPage() {
  const { data, act } = useApp();
  const today = dayKey(Date.now());
  const [kind, setKind] = useState(ACTIVITY_KINDS[0].id); const [value, setValue] = useState(30); const [title, setTitle] = useState(''); const [date, setDate] = useState(today); const [notes, setNotes] = useState('');
  const [err, setErr] = useState(''); const [editing, setEditing] = useState<string | null>(null); const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const k = kindOf(kind); const typeRef = useRef<HTMLSelectElement>(null); useHashFocus('#log', typeRef);
  const room = Math.max(0, k.dailyXpCap - paidForKindOnDay(data.state.xpLog, kind, date));
  const preview = Math.min(activityXp(k, value || 0), room);
  const submit = () => { const e = act(d => logActivity(d, { kind, value, title, date, notes })); setErr(e ?? ''); if (!e) { setTitle(''); setNotes(''); } };
  const byDay = new Map<string, Activity[]>(); for (const a of data.activities) byDay.set(a.date, [...(byDay.get(a.date) ?? []), a]);
  const days = [...byDay.keys()].sort().reverse().slice(0, 14);
  return (
    <>
      <PageHead kicker="Hunter records" title="Activity">Log practice, problems, reading and exercise. XP is capped per type per day so records stay honest.</PageHead>
      <section className="card" aria-label="Log activity"><h2>Log an activity</h2>
        <div className="stack">
          <div className="row">
            <label className="fld"><span className="muted">Type</span><select ref={typeRef} aria-label="Activity type" value={kind} onChange={e => setKind(e.target.value)}>{ACTIVITY_KINDS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="fld"><span className="muted">{k.unit === 'minutes' ? 'Minutes' : 'How many'}</span><input aria-label="Amount" type="number" min={1} max={k.maxPerEntry} value={Number.isNaN(value) ? '' : value} style={{ maxWidth: 110, minWidth: 0 }} onChange={e => setValue(Number(e.target.value))} /></label>
            <label className="fld"><span className="muted">Day</span><input aria-label="Day" type="date" value={date} min={addDays(today, -MAX_BACKDATE_DAYS)} max={today} onChange={e => setDate(e.target.value || today)} style={{ minWidth: 150 }} /></label>
          </div>
          <div className="row"><input aria-label="Title" placeholder={`Title (optional), e.g. ${k.id === 'problems' ? 'Graph theory set 4' : k.name}`} value={title} maxLength={80} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} /></div>
          <input aria-label="Activity notes" placeholder="Notes (optional)" value={notes} maxLength={1000} onChange={e => setNotes(e.target.value)} />
          <p className="muted" style={{ margin: 0 }}>{k.hint} Earns <strong className="xp" aria-label="XP preview">{preview} XP</strong> ({k.xpPerUnit} XP per {k.unit === 'minutes' ? 'minute' : 'item'}; {room} of {k.dailyXpCap} XP left today for this type){k.countsAsStudy ? ' · counts as study time' : ''}.</p>
          {err && <p role="alert" className="err" style={{ margin: 0 }}>{err}</p>}
          <div className="row"><button onClick={submit}>Log activity</button></div>
        </div>
      </section>
      <section className="card" aria-label="Activity history"><h2>Activity history</h2>
        {data.activities.length === 0 && <p className="muted">Nothing logged yet. Activities you log here count toward XP, streaks and achievements.</p>}
        {days.map(day => (
          <div key={day}><h3 className="grp">{parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}{day === today ? ' (today)' : ''}</h3>
            {byDay.get(day)!.map(a => { const ak = kindOf(a.kind); return editing === a.id ? <EditRow key={a.id} a={a} onDone={() => setEditing(null)} /> : (
              <div key={a.id} className="quest" data-activity={a.title}>
                <div style={{ minWidth: 0 }}><div className="t">{a.title}</div><div className="pills"><span className="pill">{ak.name}</span><span className="muted">{a.value} {ak.unit === 'minutes' ? 'min' : unitLabel(ak) === 'count' ? '×' : ''}</span><span className="xp">+{a.xp} XP</span></div>{a.notes && <div className="muted notes">{a.notes}</div>}</div>
                <div className="row" style={{ flex: '0 0 auto' }}>
                  <button className="ghost" aria-label={`Edit ${a.title}`} onClick={() => { setEditing(a.id); setConfirmDel(null); }}>Edit</button>
                  {confirmDel === a.id ? <><button className="danger" aria-label={`Confirm delete ${a.title}`} onClick={() => { const e = act(d => deleteActivity(d, a.id)); setErr(e ?? ''); setConfirmDel(null); }}>Delete for good</button><button className="ghost" onClick={() => setConfirmDel(null)}>Keep</button></>
                    : <button className="ghost" aria-label={`Delete ${a.title}`} onClick={() => setConfirmDel(a.id)}>Delete</button>}
                </div>
              </div>); })}
          </div>))}
        {data.activities.length > 0 && <p className="muted" style={{ marginBottom: 0 }}>Editing or deleting an entry never changes XP that was already paid.</p>}
      </section>
    </>
  );
  function EditRow({ a, onDone }: { a: Activity; onDone: () => void }) {
    const [v, setV] = useState(a.value); const [t, setT] = useState(a.title); const [n, setN] = useState(a.notes); const [d, setD] = useState(a.date); const [e, setE] = useState('');
    return (
      <div className="quest edit"><div className="stack" style={{ width: '100%' }}>
        <div className="row"><input aria-label="Edit title" value={t} maxLength={80} onChange={x => setT(x.target.value)} /><input aria-label="Edit amount" type="number" value={Number.isNaN(v) ? '' : v} style={{ maxWidth: 100, minWidth: 0 }} onChange={x => setV(Number(x.target.value))} /><input aria-label="Edit day" type="date" value={d} max={today} onChange={x => setD(x.target.value)} style={{ minWidth: 150 }} /></div>
        <input aria-label="Edit notes" value={n} maxLength={1000} onChange={x => setN(x.target.value)} />
        {e && <p role="alert" className="err" style={{ margin: 0 }}>{e}</p>}
        <div className="row"><button onClick={() => { const r = act(dd => updateActivity(dd, a.id, { value: v, title: t, notes: n, date: d })); if (r) setE(r); else onDone(); }}>Save changes</button><button className="ghost" onClick={onDone}>Cancel</button></div>
      </div></div>
    );
  }
}
