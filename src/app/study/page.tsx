'use client';
import { StartInput, startSession, pauseSession, resumeSession, discardSession, setActiveNotes, addCategory, renameCategory, deleteCategory, switchQuest, updateQuest, setQuestArchived, currentQuestId, questName, TimerState } from '@/lib/timer';
import { finishStudy } from '@/lib/actions';
import { useApp } from '../AppProvider';
import StudyPanel from './StudyPanel';

export default function StudyPage() {
  const { data, update, act, toast } = useApp();
  // All logic lives in src/lib/timer.ts; handlers run the pure function on the LATEST data. Thrown errors surface as toasts.
  const T = (fn: (t: TimerState) => TimerState) => { const e = act(d => ({ ...d, timer: fn(d.timer) })); if (e) toast(e); };
  /** Switching quest mid-session tells you which quest the clock now counts toward (nothing changes if you pick the one already running). */
  const switchTo = (id: string) => { const a = data.timer.active; const from = a ? currentQuestId(a) : null; const e = act(d => ({ ...d, timer: switchQuest(d.timer, id) })); if (e) { toast(e); return; } if (from !== id) toast(`Now counting toward ${questName(data.timer.categories.find(c => c.id === id))}`); };
  const end = () => { let note = false; update(d => { const r = finishStudy(d); note = r.noXp; return r.data; }); if (note) toast('Session saved (under 1 active minute, no XP)'); };
  return (
    <StudyPanel timer={data.timer} notify={toast}
      onStart={(i: StartInput) => T(t => startSession(t, i))} onPause={() => T(pauseSession)} onResume={() => T(resumeSession)}
      onEnd={end} onDiscard={() => T(discardSession)} onNotes={n => T(t => setActiveNotes(t, n))}
      onAddCat={(n, st) => T(t => addCategory(t, n, st))} onSwitchQuest={switchTo} onUpdateQuest={(id, patch) => T(t => updateQuest(t, id, patch))} onArchiveQuest={(id, a) => T(t => setQuestArchived(t, id, a))} onRenameCat={(id, n) => T(t => renameCategory(t, id, n))} onDeleteCat={id => T(t => deleteCategory(t, id))} />
  );
}
