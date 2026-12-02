'use client';
// Per-quest time panel (Phase 3). Pure display: every number comes from questStats()/questSessions() in src/lib/timer.ts.
import { TimerState, questStats, questSessions, questName, formatDuration } from '@/lib/timer';
import { QuestDot } from './CategoryManager';

export default function QuestTime({ timer, now }: { timer: TimerState; now: number }) {
  const stats = questStats(timer, now).filter(s => { const c = timer.categories.find(x => x.id === s.id); return !c?.archived || s.allMs > 0; });
  const max = Math.max(1, ...stats.map(s => s.allMs));
  return (
    <section className="card study-aux" aria-label="Quest time">
      <h2>Time per quest</h2>
      {stats.every(s => s.allMs === 0) && <p className="muted">No quest has any time yet. Start the timer on a quest and it will appear here.</p>}
      {stats.map(s => {
        const c = timer.categories.find(x => x.id === s.id)!; const sessions = questSessions(timer, s.id).slice(0, 5);
        return (
          <div key={s.id} className="quest-row" data-quest={s.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line, rgba(255,255,255,.08))' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center' }}><QuestDot c={c} />{questName(c)}{c.archived ? <span className="muted" style={{ marginLeft: 8, fontWeight: 400 }}>(archived)</span> : null}</strong>
              <span className="muted">{s.streakDays > 0 ? `🔥 ${s.streakDays}-day streak · ` : ''}{s.sessions} session{s.sessions === 1 ? '' : 's'}</span>
            </div>
            <div role="progressbar" aria-label={`${questName(c)} share of the longest quest`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((s.allMs / max) * 100)}
              style={{ height: 8, borderRadius: 6, background: 'rgba(255,255,255,.08)', margin: '8px 0', overflow: 'hidden' }}>
              <div style={{ width: `${(s.allMs / max) * 100}%`, height: '100%', background: c.color ?? 'var(--accent, #8b5cf6)', transition: 'width .4s ease' }} />
            </div>
            <div className="muted">Today <strong>{formatDuration(s.todayMs)}</strong> · This week <strong>{formatDuration(s.weekMs)}</strong> · All-time <strong>{formatDuration(s.allMs)}</strong></div>
            {sessions.length > 0 && (
              <details style={{ marginTop: 6 }}><summary className="muted">Recent sessions</summary>
                {sessions.map(x => <div key={x.id} className="muted" style={{ padding: '2px 0' }}>{new Date(x.startTime).toLocaleString()} · {formatDuration(x.ms)}{x.switched ? ' (switched quest mid-session)' : ''}{x.notes ? ` · ${x.notes}` : ''}</div>)}
              </details>
            )}
          </div>
        );
      })}
    </section>
  );
}
