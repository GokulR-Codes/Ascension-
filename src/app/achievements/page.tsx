'use client';
// Shadow archive: every achievement is a sigil (shape = tier, glyph = category). Unlock state comes only from saved records.
import { useMemo, useState } from 'react';
import { ACHIEVEMENTS, CATEGORIES, TIERS, TIER_XP, AchievementCategory, achievementProgress } from '@/lib/achievements';
import { useApp } from '../AppProvider';
import PageHead from '../components/PageHead';
import { CategoryGlyph, Icon, TierSigil } from '../components/Icons';

type Status = 'all' | 'unlocked' | 'locked';
const fmt = (n: number, unit: string) => (unit === 'hours' ? n.toFixed(1) : Math.floor(n).toLocaleString());
export default function AchievementsPage() {
  const { data } = useApp();
  const [cat, setCat] = useState<AchievementCategory | 'all'>('all'); const [status, setStatus] = useState<Status>('all'); const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => achievementProgress(data, Date.now()), [data]);
  const unlocked = rows.filter(r => r.unlockedAt).length;
  const xp = data.state.xpLog.filter(t => t.sourceType === 'achievement').reduce((s, t) => s + t.amount, 0);
  const shown = rows.filter(r => (cat === 'all' || r.def.category === cat) && (status === 'all' || (status === 'unlocked') === !!r.unlockedAt))
    .sort((a, b) => (a.unlockedAt && b.unlockedAt ? Date.parse(b.unlockedAt) - Date.parse(a.unlockedAt) : a.unlockedAt ? -1 : b.unlockedAt ? 1 : b.pct - a.pct));
  return (
    <>
      <PageHead kicker="Shadow archive" title="Achievements">Every milestone you have earned, and how close the next ones are. Bonus XP is paid once, when a sigil is first unlocked.</PageHead>
      <section className="sect" aria-label="Achievement summary">
        <div className="stats">
          <div className="stat"><div className="muted">Unlocked</div><div className="v" data-stat="unlocked">{unlocked} / {ACHIEVEMENTS.length}</div></div>
          <div className="stat"><div className="muted">Bonus XP earned</div><div className="v">{xp}</div></div>
          {TIERS.map(t => <div className={`stat tier-stat tier-${t}`} key={t}><div className="muted">{t[0].toUpperCase() + t.slice(1)}</div><div className="v">{rows.filter(r => r.unlockedAt && r.def.tier === t).length} / {rows.filter(r => r.def.tier === t).length}</div></div>)}
        </div>
        <div className="divisions" aria-label="Progress by category">
          {CATEGORIES.map(c => { const all = rows.filter(r => r.def.category === c.id); const got = all.filter(r => r.unlockedAt).length; return (
            <div className="division" key={c.id}><span className="division-ico" aria-hidden="true"><CategoryGlyph cat={c.id} size={20} /></span><span className="division-t">{c.name}</span><span className="muted num">{got} / {all.length}</span>
              <div className="bar small" aria-hidden="true"><div className="fill" style={{ width: `${all.length ? (got / all.length) * 100 : 0}%` }} /></div></div>); })}
        </div>
      </section>
      <section className="sect" aria-label="Achievement gallery">
        <div className="row between">
          <div className="seg" role="group" aria-label="Category">
            <button className={`ghost ${cat === 'all' ? 'on' : ''}`} aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All</button>
            {CATEGORIES.map(c => <button key={c.id} className={`ghost ${cat === c.id ? 'on' : ''}`} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Status">
            {(['all', 'unlocked', 'locked'] as const).map(s => <button key={s} className={`ghost ${status === s ? 'on' : ''}`} aria-pressed={status === s} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
          </div>
        </div>
        {shown.length === 0 && <p className="muted">Nothing matches these filters.</p>}
        <ul className="agrid" aria-label="Achievements">
          {shown.map(r => { const hidden = r.def.hidden && !r.unlockedAt; const isOpen = open === r.def.id; return (
            <li key={r.def.id} className={`ach tier-${r.def.tier} ${r.unlockedAt ? 'got' : 'locked'}`} data-ach={r.def.id} data-unlocked={r.unlockedAt ? 'yes' : 'no'}>
              <div className="ach-top">
                <span className="sigil-wrap" aria-hidden="true"><TierSigil tier={r.def.tier} size={46} /><span className="sigil-glyph">{hidden ? Icon.lock(16) : <CategoryGlyph cat={r.def.category} size={16} />}</span></span>
                <div className="ach-head"><span className="ach-name">{hidden ? 'Hidden achievement' : r.def.name}</span><span className={`tier ${r.def.tier}`}>{r.def.tier}</span></div>
              </div>
              <p className="muted ach-desc">{hidden ? 'Keep playing to discover this one.' : r.def.desc}</p>
              {r.unlockedAt
                ? <div className="xp">Unlocked {new Date(r.unlockedAt).toLocaleDateString()} · +{TIER_XP[r.def.tier]} XP</div>
                : !hidden && <><div className="bar small" role="progressbar" aria-label={`${r.def.name} progress`} aria-valuenow={Math.round(r.pct)} aria-valuemin={0} aria-valuemax={100}><div className="fill" style={{ width: `${r.pct}%` }} /></div><div className="muted">{fmt(r.current, r.def.unit)} / {fmt(r.target, r.def.unit)} {r.def.unit} · +{TIER_XP[r.def.tier]} XP</div></>}
              {!hidden && <><button className="ghost sm ach-more" aria-expanded={isOpen} aria-label={`Details: ${r.def.name}`} onClick={() => setOpen(isOpen ? null : r.def.id)}>{isOpen ? 'Hide details' : 'Details'}</button>
                {isOpen && <dl className="ach-detail"><dt>Category</dt><dd>{CATEGORIES.find(c => c.id === r.def.category)?.name}</dd><dt>Requirement</dt><dd>{fmt(r.target, r.def.unit)} {r.def.unit}</dd><dt>Bonus</dt><dd>{TIER_XP[r.def.tier]} XP, paid once</dd><dt>Status</dt><dd>{r.unlockedAt ? `Unlocked ${new Date(r.unlockedAt).toLocaleString()}` : `${Math.floor(r.pct)}% complete`}</dd></dl>}</>}
            </li>); })}
        </ul>
      </section>
    </>
  );
}
