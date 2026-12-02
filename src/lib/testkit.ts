// Test helpers (not shipped to the UI): builds realistic Checkpoint-04 ("v1") saves with the real engine + timer.
import { createQuest, completeQuest, GameState } from './engine';
import { defaultTimerState, startSession, pauseSession, resumeSession, endSession, TimerState, StudyCategory, OTHER_CATEGORY_ID } from './timer';
import { LegacySource } from './storage';

/** Production ships no seeded subjects, so tests bring their own (neutral) ones. */
export const TEST_CATEGORIES: StudyCategory[] = [{ id: 'math', name: 'Mathematics' }, { id: 'programming', name: 'Programming' }, { id: 'ai', name: 'AI' }, { id: 'ml', name: 'ML' }, { id: 'reading', name: 'Reading' }, { id: OTHER_CATEGORY_ID, name: 'Other' }];
export const testTimer = (): TimerState => ({ ...defaultTimerState(), categories: TEST_CATEGORIES.map(c => ({ ...c })) });
export const L = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).toISOString();
export interface V1Save { name: string; avatar: string | null; state: GameState; timer: TimerState }
/** A save exactly as Checkpoint 04 wrote it: no schemaVersion, no completions, optional running session. */
export function makeV1Save(opts: { activeSession?: boolean } = {}): V1Save {
  let game: GameState = { quests: [], xpLog: [] };
  const q1 = createQuest('Finish graph theory chapter', 'NORMAL', L(2026, 3, 1, 8)); const q2 = createQuest('Solve 5 practice problems', 'HARD', L(2026, 3, 1, 9)); const q3 = createQuest('Open quest', 'EASY', L(2026, 3, 2, 9));
  game = { quests: [q3, q2, q1], xpLog: [] };
  game = completeQuest(game, q1.id, L(2026, 3, 1, 10)).state; game = completeQuest(game, q2.id, L(2026, 3, 2, 11)).state;
  let timer = testTimer();
  timer = startSession(timer, { categoryId: 'math', mode: 'stopwatch', id: 'S-done' }, L(2026, 3, 2, 9, 0));
  ({ timer, game } = endSession({ timer, game }, L(2026, 3, 2, 9, 45)));
  if (opts.activeSession) {
    timer = startSession(timer, { categoryId: 'programming', mode: 'pomodoro', id: 'S-live', notes: 'migration test' }, L(2026, 3, 3, 9, 0));
    timer = pauseSession(timer, L(2026, 3, 3, 9, 10)); timer = resumeSession(timer, L(2026, 3, 3, 9, 20));
  }
  // Checkpoint 04 had no completion log: strip it so the fixture is a faithful v1 save.
  return { name: 'Tester', avatar: 'data:image/jpeg;base64,AAAA', state: { quests: game.quests, xpLog: game.xpLog }, timer };
}
export class FakeLegacy implements LegacySource {
  migrated: string | null = null;
  constructor(public value: string | null) {}
  read() { return this.value; }
  markMigrated(i: string) { this.migrated = i; }
}
