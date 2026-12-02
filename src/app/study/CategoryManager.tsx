'use client';
// Quest manager (Phase 3). Create / rename / colour / icon-tag / archive / delete. The protected fallback quest is shown as "General".
import { useState } from 'react';
import { StudyCategory, OTHER_CATEGORY_ID, QuestStyle, questName } from '@/lib/timer';

export const QUEST_ICONS = ['📚', '🧮', '💻', '🎸', '✍️', '🏃', '🎨', '🔬', '🎯', '🧠'];
export const QUEST_COLORS = ['#8b5cf6', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#f472b6', '#a3e635', '#fb923c'];
/** Optional starting points. None is created or selected until the user clicks one. */
const TEMPLATES: { name: string; icon: string; color: string }[] = [
  { name: 'Maths', icon: '🧮', color: '#38bdf8' }, { name: 'Coding', icon: '💻', color: '#8b5cf6' }, { name: 'Reading', icon: '📚', color: '#fbbf24' },
  { name: 'Guitar', icon: '🎸', color: '#fb7185' }, { name: 'Writing', icon: '✍️', color: '#34d399' }, { name: 'Fitness', icon: '🏃', color: '#fb923c' },
];

export const QuestDot = ({ c }: { c: StudyCategory }) => (
  <span aria-hidden="true" className="quest-dot" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: 7, marginRight: 8, fontSize: 13, background: c.color ?? 'var(--line, #444)' }}>{c.icon ?? ''}</span>
);

export default function CategoryManager(p: {
  categories: StudyCategory[]; activeCategoryId?: string;
  onAdd: (name: string, style?: QuestStyle) => void; onRename: (id: string, name: string) => void; onDelete: (id: string) => void;
  onUpdate?: (id: string, patch: { name?: string } & QuestStyle) => void; onArchive?: (id: string, archived: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(''); const [color, setColor] = useState(QUEST_COLORS[0]); const [icon, setIcon] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string; color: string; icon: string } | null>(null);
  const add = () => { p.onAdd(name, { color, icon: icon || null }); setName(''); setIcon(''); };
  const save = () => { if (!editing) return; if (p.onUpdate) p.onUpdate(editing.id, { name: editing.name, color: editing.color, icon: editing.icon || null }); else p.onRename(editing.id, editing.name); setEditing(null); };
  const have = new Set(p.categories.map(c => c.name.toLowerCase()));
  const live = p.categories.filter(c => !c.archived), archived = p.categories.filter(c => c.archived);
  const row = (c: StudyCategory) => (
    <div key={c.id} className="quest">
      {editing?.id === c.id ? (
        <div className="stack" style={{ flex: 1 }}>
          <input aria-label={`Rename ${questName(c)}`} autoFocus value={editing.name} maxLength={40} onChange={e => setEditing({ ...editing, name: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(null); }} />
          {p.onUpdate && (
            <div className="row" style={{ alignItems: 'center' }}>
              <input type="color" aria-label={`Colour for ${questName(c)}`} value={editing.color} onChange={e => setEditing({ ...editing, color: e.target.value })} style={{ width: 44, flex: '0 0 auto' }} />
              <select aria-label={`Icon for ${questName(c)}`} value={editing.icon} onChange={e => setEditing({ ...editing, icon: e.target.value })} style={{ maxWidth: 110, flex: '0 0 auto' }}>
                <option value="">No icon</option>{QUEST_ICONS.map(i => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
          )}
        </div>
      ) : <span style={{ display: 'inline-flex', alignItems: 'center' }}><QuestDot c={c} />{questName(c)}{c.archived ? <span className="muted" style={{ marginLeft: 8 }}>(archived)</span> : null}</span>}
      <div className="row">
        {editing?.id === c.id
          ? <><button onClick={save}>Save</button><button className="ghost" onClick={() => setEditing(null)}>Cancel</button></>
          : <button className="ghost" onClick={() => setEditing({ id: c.id, name: c.name, color: c.color ?? QUEST_COLORS[0], icon: c.icon ?? '' })} aria-label={`Edit ${questName(c)}`}>Edit</button>}
        {p.onArchive && c.id !== OTHER_CATEGORY_ID && editing?.id !== c.id && (
          <button className="ghost" disabled={!c.archived && c.id === p.activeCategoryId} aria-label={`${c.archived ? 'Unarchive' : 'Archive'} ${questName(c)}`}
            title={!c.archived && c.id === p.activeCategoryId ? 'In use by the active session' : 'Archived quests are hidden from the timer but keep their history'} onClick={() => p.onArchive!(c.id, !c.archived)}>{c.archived ? 'Unarchive' : 'Archive'}</button>
        )}
        {c.id !== OTHER_CATEGORY_ID && editing?.id !== c.id && (
          <button className="ghost" disabled={c.id === p.activeCategoryId} title={c.id === p.activeCategoryId ? 'In use by the active session' : undefined} aria-label={`Delete ${questName(c)}`}
            onClick={() => { if (window.confirm(`Delete "${questName(c)}"? Its past sessions move to "General".`)) p.onDelete(c.id); }}>Delete</button>
        )}
      </div>
    </div>
  );
  return (
    <section className="card" aria-label="Quests">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Quests</h2>
        <button className="ghost" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide' : 'Manage'}</button>
      </div>
      {open && (
        <div style={{ marginTop: 12 }}>
          <div className="row" style={{ alignItems: 'center' }}>
            <input aria-label="New category name" placeholder="New quest, e.g. Guitar" value={name} maxLength={40} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} />
            <input type="color" aria-label="New quest colour" value={color} onChange={e => setColor(e.target.value)} style={{ width: 44, flex: '0 0 auto' }} />
            <select aria-label="New quest icon" value={icon} onChange={e => setIcon(e.target.value)} style={{ maxWidth: 110, flex: '0 0 auto' }}><option value="">No icon</option>{QUEST_ICONS.map(i => <option key={i} value={i}>{i}</option>)}</select>
            <button onClick={add}>Add</button>
          </div>
          {TEMPLATES.some(t => !have.has(t.name.toLowerCase())) && (
            <div style={{ marginTop: 10 }}>
              <span className="muted">Suggested quests (optional):</span>
              <div className="row" style={{ flexWrap: 'wrap', marginTop: 6 }}>
                {TEMPLATES.filter(t => !have.has(t.name.toLowerCase())).map(t => <button key={t.name} className="ghost" aria-label={`Add suggested quest ${t.name}`} onClick={() => p.onAdd(t.name, { color: t.color, icon: t.icon })}>{t.icon} {t.name}</button>)}
              </div>
            </div>
          )}
          {live.map(row)}
          {archived.length > 0 && <><h3 className="muted" style={{ marginTop: 16 }}>Archived</h3>{archived.map(row)}</>}
        </div>
      )}
    </section>
  );
}
