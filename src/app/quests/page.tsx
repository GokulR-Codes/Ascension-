'use client';
import { useRef, useState } from 'react';
import { Quest, dueState, sortQuests, describeDue, describeRecurrence } from '@/lib/engine';
import { addQuest, editQuest, removeQuest, finishQuest, reopen } from '@/lib/actions';
import { dayKey } from '@/lib/dates';
import { useApp } from '../AppProvider';
import QuestForm, { QuestValues } from './QuestForm';
import PageHead from '../components/PageHead';
import { DifficultySeal } from '../components/Icons';
import { useHashFocus } from '../components/useHashFocus';

const toPatch = (v: QuestValues) => ({ title: v.title, difficulty: v.difficulty, priority: v.priority, deadline: v.deadline || null, recurrence: v.recurrence, notes: v.notes });
export default function QuestsPage() {
  const { data, act } = useApp();
  const [editing, setEditing] = useState<string | null>(null); const [confirmDel, setConfirmDel] = useState<string | null>(null); const [err, setErr] = useState('');
  const [filter, setFilter] = useState<'active' | 'done' | 'all'>('active');
  const today = dayKey(Date.now()); const titleRef = useRef<HTMLInputElement>(null); useHashFocus('#new', titleRef);
  const sorted = sortQuests(data.state.quests, today);
  const shown = sorted.filter(q => (filter === 'all' ? true : filter === 'done' ? q.status === 'done' : q.status === 'open'));
  const groups: { id: string; label: string; items: Quest[] }[] = [
    { id: 'overdue', label: 'Overdue', items: shown.filter(q => q.status === 'open' && dueState(q, today) === 'overdue') },
    { id: 'today', label: 'Due today', items: shown.filter(q => q.status === 'open' && dueState(q, today) === 'today') },
    { id: 'upcoming', label: 'Upcoming', items: shown.filter(q => q.status === 'open' && dueState(q, today) === 'upcoming') },
    { id: 'none', label: 'No deadline', items: shown.filter(q => q.status === 'open' && dueState(q, today) === 'none') },
    { id: 'done', label: 'Completed', items: shown.filter(q => q.status === 'done') },
  ].filter(g => g.items.length);
  const open = data.state.quests.filter(q => q.status === 'open').length;
  const run = (fn: Parameters<typeof act>[0]) => { const e = act(fn); setErr(e ?? ''); return e; };

  return (
    <>
      <PageHead kicker="Hunter missions" title="Missions">Post missions, clear them for XP. Harder missions pay more; recurring ones pay once per occurrence.</PageHead>
      <section className="card" aria-label="New mission"><h2>New mission</h2>
        <QuestForm titleRef={titleRef} submitLabel="Add mission" onSubmit={v => run(d => addQuest(d, v.title, v.difficulty, { priority: v.priority, deadline: v.deadline || null, recurrence: v.recurrence, notes: v.notes }))} /></section>
      <section className="card" aria-label="Missions">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0 }}>Missions <span className="muted">({open} open)</span></h2>
          <div className="seg" role="group" aria-label="Filter missions">{(['active', 'done', 'all'] as const).map(f => <button key={f} className={`ghost ${filter === f ? 'on' : ''}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'active' ? 'Active' : f === 'done' ? 'Completed' : 'All'}</button>)}</div>
        </div>
        {err && <p role="alert" className="err">{err}</p>}
        {data.state.quests.length === 0 && <p className="muted">No missions yet. Add one above; completing it earns XP.</p>}
        {data.state.quests.length > 0 && shown.length === 0 && <p className="muted">Nothing here.</p>}
        {groups.map(g => (
          <div key={g.id} aria-label={g.label}>
            <h3 className={`grp ${g.id}`}>{g.label} <span className="muted">· {g.items.length}</span></h3>
            {g.items.map(q => editing === q.id ? (
              <div key={q.id} className="quest edit"><div style={{ width: '100%' }}><QuestForm initial={q} submitLabel="Save changes" onCancel={() => setEditing(null)} onSubmit={v => { const e = run(d => editQuest(d, q.id, toPatch(v))); if (!e) setEditing(null); return e; }} /></div></div>
            ) : (
              <div key={q.id} className={`quest mission d-${q.difficulty} ${q.status}`} data-quest={q.title}>
                <span className="mission-seal" aria-hidden="true"><DifficultySeal d={q.difficulty} size={34} /></span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="t">{q.title}</div>
                  <div className="pills">
                    <span className="diff">{q.difficulty} · {q.xpReward} XP</span>
                    {q.priority && q.priority !== 'MEDIUM' && <span className={`pill pr-${q.priority}`}>{q.priority}</span>}
                    {q.deadline && q.status === 'open' && <span className={`pill due-${dueState(q, today)}`}>{describeDue(q.deadline, today)}</span>}
                    {q.recurrence && <span className="pill rep">{describeRecurrence(q.recurrence)}</span>}
                    {q.recurrence && q.completedAt && <span className="muted">last done {new Date(q.completedAt).toLocaleDateString()}</span>}
                    {q.status === 'done' && q.completedAt && <span className="muted">done {new Date(q.completedAt).toLocaleDateString()}</span>}
                  </div>
                  {q.notes && <div className="muted notes">{q.notes}</div>}
                </div>
                <div className="row" style={{ flex: '0 0 auto' }}>
                  {q.status === 'open' ? <button onClick={() => run(d => finishQuest(d, q.id))}>Complete</button> : <button className="ghost" onClick={() => run(d => reopen(d, q.id))}>Reopen</button>}
                  <button className="ghost" aria-label={`Edit ${q.title}`} onClick={() => { setEditing(q.id); setConfirmDel(null); }}>Edit</button>
                  {confirmDel === q.id
                    ? <><button className="danger" aria-label={`Confirm delete ${q.title}`} onClick={() => { run(d => removeQuest(d, q.id)); setConfirmDel(null); }}>Delete for good</button><button className="ghost" onClick={() => setConfirmDel(null)}>Keep</button></>
                    : <button className="ghost" aria-label={`Delete ${q.title}`} onClick={() => setConfirmDel(q.id)}>Delete</button>}
                </div>
              </div>
            ))}
          </div>
        ))}
        <p className="muted" style={{ marginBottom: 0 }}>Deleting or reopening a mission never removes or repeats XP you have already earned.</p>
      </section>
    </>
  );
}
