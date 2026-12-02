'use client';
import { RefObject, useState } from 'react';
import { Difficulty, Priority, PRIORITIES, QUEST_XP, Quest, Recurrence } from '@/lib/engine';

export interface QuestValues { title: string; difficulty: Difficulty; priority: Priority; deadline: string; recurrence: Recurrence | null; notes: string }
const WD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], WD_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export default function QuestForm({ initial, onSubmit, onCancel, submitLabel, titleRef }: { titleRef?: RefObject<HTMLInputElement | null>; initial?: Quest; onSubmit: (v: QuestValues) => string | null; onCancel?: () => void; submitLabel: string }) {
  const done = initial?.status === 'done';
  const [v, setV] = useState<QuestValues>({ title: initial?.title ?? '', difficulty: initial?.difficulty ?? 'NORMAL', priority: initial?.priority ?? 'MEDIUM', deadline: initial?.deadline ?? '', recurrence: initial?.recurrence ?? null, notes: initial?.notes ?? '' });
  const [err, setErr] = useState('');
  const set = (p: Partial<QuestValues>) => setV(x => ({ ...x, ...p }));
  const rec = v.recurrence;
  const go = () => { const e = onSubmit(v); setErr(e ?? ''); if (!e && !initial) setV(x => ({ ...x, title: '', notes: '', deadline: '', recurrence: null })); };
  return (
    <div className="stack qform">
      <div className="row">
        <input ref={titleRef} aria-label="Mission title" placeholder="New mission, e.g. Finish graph theory chapter" value={v.title} maxLength={120} onChange={e => set({ title: e.target.value })} onKeyDown={e => e.key === 'Enter' && go()} />
      </div>
      <div className="row">
        <label className="fld"><span className="muted">Difficulty</span>
          <select aria-label="Difficulty" value={v.difficulty} disabled={done} onChange={e => set({ difficulty: e.target.value as Difficulty })}>{(Object.keys(QUEST_XP) as Difficulty[]).map(k => <option key={k} value={k}>{k} · {QUEST_XP[k]} XP</option>)}</select></label>
        <label className="fld"><span className="muted">Priority</span>
          <select aria-label="Priority" value={v.priority} onChange={e => set({ priority: e.target.value as Priority })}>{PRIORITIES.slice().reverse().map(p => <option key={p} value={p}>{p}</option>)}</select></label>
        <label className="fld"><span className="muted">{rec ? 'First due date' : 'Deadline'}</span>
          <input aria-label="Deadline" type="date" value={v.deadline} onChange={e => set({ deadline: e.target.value })} style={{ minWidth: 150 }} /></label>
        <label className="fld"><span className="muted">Repeat</span>
          <select aria-label="Repeat" value={rec?.freq ?? 'none'} disabled={done} onChange={e => set({ recurrence: e.target.value === 'none' ? null : { freq: e.target.value as Recurrence['freq'], interval: rec?.interval ?? 1 } })}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
      </div>
      {rec && !done && (
        <div className="row" style={{ alignItems: 'center' }}>
          <label className="row" style={{ alignItems: 'center' }}><span className="muted">Every</span>
            <input aria-label="Repeat interval" type="number" min={1} max={365} value={rec.interval} style={{ maxWidth: 80, flex: '0 0 auto', minWidth: 0 }} onChange={e => set({ recurrence: { ...rec, interval: Math.floor(Number(e.target.value)) } })} />
            <span className="muted">{rec.freq === 'daily' ? 'day(s)' : rec.freq === 'weekly' ? 'week(s)' : 'month(s)'}</span></label>
          {rec.freq === 'weekly' && <div className="seg" role="group" aria-label="Repeat on weekdays">{WD.map((d, i) => { const on = rec.weekdays?.includes(i); return <button key={i} type="button" className={`ghost ${on ? 'on' : ''}`} aria-pressed={!!on} aria-label={WD_FULL[i]} style={{ minWidth: 40, padding: 0 }}
            onClick={() => { const cur = rec.weekdays ?? []; const next = on ? cur.filter(x => x !== i) : [...cur, i]; set({ recurrence: { ...rec, weekdays: next } }); }}>{d}</button>; })}</div>}
          <span className="muted">Pays XP once per occurrence, only when due.</span>
        </div>
      )}
      <input aria-label="Notes" placeholder="Notes (optional)" value={v.notes} maxLength={1000} onChange={e => set({ notes: e.target.value })} />
      {err && <p role="alert" className="err" style={{ margin: 0 }}>{err}</p>}
      <div className="row"><button onClick={go}>{submitLabel}</button>{onCancel && <button className="ghost" onClick={onCancel}>Cancel</button>}</div>
    </div>
  );
}
