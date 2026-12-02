// AppData-level actions used by the UI. They wrap the pure engine/timer functions so that no handler can accidentally drop
// sibling fields (completions, activities...). Each returns the next AppData or throws an Error with a user-readable message.
import { AppData } from './schema';
import { Difficulty, QuestOptions, QuestPatch, createQuest, completeQuest, reopenQuest, updateQuest, deleteQuest } from './engine';
import { endSession } from './timer';

export const addQuest = (d: AppData, title: string, difficulty: Difficulty, opts: QuestOptions = {}, now?: string): AppData =>
  ({ ...d, state: { ...d.state, quests: [createQuest(title, difficulty, now, opts), ...d.state.quests] } });
export const editQuest = (d: AppData, id: string, patch: QuestPatch, now?: string): AppData => ({ ...d, state: { ...d.state, ...updateQuest(d.state, id, patch, now) } });
export const removeQuest = (d: AppData, id: string): AppData => ({ ...d, state: { ...d.state, ...deleteQuest(d.state, id) } });
export const finishQuest = (d: AppData, id: string, now?: string): AppData => { const r = completeQuest(d.state, id, now); return r.state === d.state ? d : { ...d, state: { ...d.state, ...r.state, completions: r.state.completions ?? d.state.completions } }; };
export const reopen = (d: AppData, id: string): AppData => ({ ...d, state: { ...d.state, ...reopenQuest(d.state, id) } });
export function finishStudy(d: AppData, now?: string): { data: AppData; noXp: boolean } {
  const r = endSession({ timer: d.timer, game: d.state }, now);
  return { data: { ...d, timer: r.timer, state: { ...d.state, ...r.game } }, noXp: !!r.session && !r.award?.tx };
}
