'use client';
// Study timer UI. All time math lives in src/lib/timer.ts; this file only renders and forwards events.
// The interval below only triggers a repaint: every displayed number is recomputed from timestamps.
import { useEffect, useRef, useState } from 'react';
import { TimerState, TimerMode, StartInput, QuestStyle, timerView, sessionStatus, studySummary, formatClock, formatDuration, POMODORO_DEFAULT, questName, currentQuestId } from '@/lib/timer';
import QuestTime from './QuestTime';
import CategoryManager from './CategoryManager';
import PageHead from '../components/PageHead';
import { useHashFocus } from '../components/useHashFocus';
import { AmbientToggle, FocusModeButton, FocusRing, useFocusMode } from './FocusExtras';

export interface StudyPanelProps {
  timer: TimerState;
  onStart: (i: StartInput) => void; onPause: () => void; onResume: () => void; onEnd: () => void; onDiscard: () => void;
  onNotes: (n: string) => void;
  onAddCat: (n: string, style?: QuestStyle) => void; onRenameCat: (id: string, n: string) => void; onDeleteCat: (id: string) => void;
  /** Phase 3 (optional so older callers keep working): switch quest mid-session, restyle, archive. */
  onSwitchQuest?: (id: string) => void; onUpdateQuest?: (id: string, patch: { name?: string } & QuestStyle) => void; onArchiveQuest?: (id: string, archived: boolean) => void;
  notify: (t: string) => void;
}

function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);   // repaint instantly when a throttled tab wakes up
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [running]);
  return now;
}

const MODES: { id: TimerMode; label: string }[] = [{ id: 'stopwatch', label: 'Stopwatch' }, { id: 'pomodoro', label: 'Pomodoro' }, { id: 'custom', label: 'Custom' }];

export default function StudyPanel(p: StudyPanelProps) {
  const a = p.timer.active;
  const running = !!a && sessionStatus(a) === 'active';
  const now = useNow(running);
  const [cat, setCat] = useState('');
  const [mode, setMode] = useState<TimerMode>('stopwatch');
  const [minutes, setMinutes] = useState(45);
  const [notes, setNotes] = useState('');
  const startBtn = useRef<HTMLButtonElement>(null); useHashFocus('#start', startBtn);
  const [fm, setFm] = useFocusMode(); useEffect(() => { if (!a) setFm(false); }, [a, setFm]);
  const pickable = p.timer.categories.filter(c => !c.archived);   // archived quests are hidden from the pickers (their history stays)
  const catId = pickable.some(c => c.id === cat) ? cat : pickable[0]?.id;
  const catName = (id: string) => questName(p.timer.categories.find(c => c.id === id));
  const label = (c: { id: string; name: string; icon?: string }) => `${c.icon ? c.icon + ' ' : ''}${questName(c)}`;

  const view = a ? timerView(a, now) : null;
  const sum = studySummary(p.timer, now);

  // announce Pomodoro phase changes (only a toast; the phase itself is derived from timestamps)
  const lastPhase = useRef<string | null>(null);
  useEffect(() => {
    const ph = view?.phase ?? null;
    if (ph && lastPhase.current && ph !== lastPhase.current) p.notify(ph === 'study' ? 'Focus time. Back to it.' : ph === 'break' ? 'Break time.' : 'Long break. You earned it.');
    lastPhase.current = ph;
  });
  const reachedRef = useRef(false);
  useEffect(() => {
    if (view?.targetReached && !reachedRef.current) p.notify('Target reached. End the session to claim XP.');
    reachedRef.current = !!view?.targetReached;
  });

  const history = [...p.timer.sessions].sort((x, y) => Date.parse(y.endTime) - Date.parse(x.endTime)).slice(0, 15);

  return (
    <>
      <PageHead kicker="Focus ritual" title="Study">Open a gate, hold your focus, then claim the XP. Only active study time counts.</PageHead>
      <section className="card ritual-card" aria-label="Study timer" data-guide="study-timer">
        <h2>Study timer</h2>
        {!a || !view ? (
          <div className="stack">
            <div className="row">
              <select aria-label="Study category" value={catId} onChange={e => setCat(e.target.value)}>
                {pickable.map(c => <option key={c.id} value={c.id}>{label(c)}</option>)}
              </select>
              <div className="seg" role="group" aria-label="Timer mode">
                {MODES.map(m => <button key={m.id} className={`ghost ${mode === m.id ? 'on' : ''}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>)}
              </div>
            </div>
            {mode === 'custom' && (
              <label className="row" style={{ alignItems: 'center' }}>
                <span className="muted">Duration (minutes)</span>
                <input type="number" min={1} max={1440} value={minutes} style={{ maxWidth: 120, flex: '0 0 auto' }} onChange={e => setMinutes(Number(e.target.value))} />
              </label>
            )}
            {mode === 'pomodoro' && <p className="muted" style={{ margin: 0 }}>{POMODORO_DEFAULT.studyMin} min focus · {POMODORO_DEFAULT.breakMin} min break · {POMODORO_DEFAULT.longBreakMin} min long break after {POMODORO_DEFAULT.intervalsBeforeLong} intervals. Breaks never count as study time.</p>}
            <div className="row">
              <input aria-label="Session notes" placeholder="Notes (optional), e.g. Chapter 4 problems" value={notes} maxLength={500} onChange={e => setNotes(e.target.value)} />
              <button ref={startBtn} onClick={() => { p.onStart({ categoryId: catId, mode, targetMinutes: minutes, notes }); setNotes(''); }}>Start session</button>
            </div>
            <p className="muted" style={{ margin: 0 }}>1 XP per active minute (max 240), +10 focus bonus at 25+ active minutes. Paused and break time never count.</p>
          </div>
        ) : (
          <div className="stack">
            <div className="muted">{catName(currentQuestId(a))} · {a.mode}{a.mode === 'custom' ? ` · ${a.targetMinutes} min` : ''} <span className={`badge ${view.status}`}>{view.status === 'paused' ? 'Paused' : view.phase && view.phase !== 'study' ? 'On break' : 'Studying'}</span></div>
            <FocusRing activeMs={view.activeMs}><div className="clock" role="timer" aria-label={view.label}>{formatClock(view.displayMs, a.mode === 'stopwatch' ? 'floor' : 'ceil')}</div></FocusRing>
            <div className="stats" aria-label="Live study totals" style={{ marginTop: 4 }}>
              <div className="stat"><div className="muted">Today (all quests)</div><div className="v" data-live="today">{formatDuration(sum.today)}</div></div>
              <div className="stat"><div className="muted">All-time</div><div className="v" data-live="lifetime">{formatDuration(sum.lifetime)}</div></div>
            </div>
            {p.onSwitchQuest && (
              <label className="row" style={{ alignItems: 'center' }}>
                <span className="muted">Quest</span>
                <select aria-label="Switch quest" value={currentQuestId(a)} onChange={e => p.onSwitchQuest!(e.target.value)} style={{ maxWidth: 240 }}>
                  {pickable.map(c => <option key={c.id} value={c.id}>{label(c)}</option>)}
                  {!pickable.some(c => c.id === currentQuestId(a)) && <option value={currentQuestId(a)}>{catName(currentQuestId(a))}</option>}
                </select>
              </label>
            )}
            <div className="muted ritual-note">{view.activeMs >= 25 * 60000 ? 'Focus bonus earned (+10 XP when you end the session).' : 'The ring fills toward the 25-minute focus bonus.'}</div>
            <div className="row"><FocusModeButton on={fm} set={setFm} /><AmbientToggle /></div>
            <div className="muted">
              {view.label}{a.mode === 'pomodoro' ? ` · interval ${view.intervalInCycle} of ${(a.pomodoro ?? POMODORO_DEFAULT).intervalsBeforeLong}` : ''} · study time so far <strong>{formatDuration(view.activeMs)}</strong>
              {view.targetReached ? ' · target reached' : ''}
            </div>
            <input aria-label="Session notes" placeholder="Notes" value={a.notes} maxLength={500} onChange={e => p.onNotes(e.target.value)} />
            <div className="row">
              {view.status === 'paused' ? <button onClick={p.onResume}>Resume</button> : <button className="ghost" onClick={p.onPause}>Pause</button>}
              <button onClick={p.onEnd}>End &amp; claim XP</button>
              <button className="ghost" onClick={() => { if (window.confirm('Discard this session? No time or XP will be saved.')) p.onDiscard(); }}>Discard</button>
            </div>
          </div>
        )}
      </section>

      <section className="card study-aux" aria-label="Study statistics">
        <h2>Study time</h2>
        <div className="stats">
          {([['Today', sum.today], ['This week', sum.week], ['This month', sum.month], ['Lifetime', sum.lifetime]] as const).map(([l, v]) => (
            <div className="stat" key={l}><div className="muted">{l}</div><div className="v">{formatDuration(v)}</div></div>
          ))}
        </div>
        <h2 style={{ marginTop: 20 }}>Session history</h2>
        {history.length === 0 && <p className="muted">Finished sessions appear here with their duration and XP.</p>}
        {history.map(s => (
          <div key={s.id} className="quest">
            <div><div className="t">{catName(s.categoryId)}{s.switches?.length ? ` +${new Set(s.switches.map(w => w.categoryId)).size} more` : ''} · {formatDuration(s.activeDuration * 1000)}</div>
              <span className="muted">{new Date(s.startTime).toLocaleString()} · {s.mode}{s.notes ? ` · ${s.notes}` : ''}</span></div>
            <span className="xp">+{s.xpAwarded} XP</span>
          </div>
        ))}
      </section>

      <QuestTime timer={p.timer} now={now} />

      <div className="study-aux" data-guide="study-quests"><CategoryManager categories={p.timer.categories} activeCategoryId={a ? currentQuestId(a) : undefined} onAdd={p.onAddCat} onRename={p.onRenameCat} onDelete={p.onDeleteCat} onUpdate={p.onUpdateQuest} onArchive={p.onArchiveQuest} /></div>
    </>
  );
}
