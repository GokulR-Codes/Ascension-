// Derived presentation state for the hunter stage and the world: pure functions of REAL state (timer, saved XP events). No XP is created here.
import type { ActiveSession } from './timer';
import { sessionStatus } from './timer';

export type HunterState = 'idle' | 'focus' | 'xp' | 'quest' | 'achievement' | 'level' | 'rank';
export type PulseKind = 'xp' | 'quest' | 'study' | 'activity' | 'achievement' | 'level' | 'rank';
export const HUNTER_EVOLUTION_TITLES = [
  'Rookie Scholar', 'Focus Apprentice', 'Starlit Adept', 'Mana Ranger', 'Focus Ranger',
  'Timeblade Guardian', 'Time Samurai', 'Astral Warden', 'Void Ascendant', 'Transcendent Hunter',
] as const;
export interface HunterEvolution { level: number; stage: number; cycle: number; title: string; layers: number }
/** Ten named visual stages; after level 10 the pattern loops while the first ten artwork layers stay unlocked. */
export function hunterEvolution(level: number): HunterEvolution {
  const safe = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const stage = ((safe - 1) % 10) + 1;
  return { level: safe, stage, cycle: Math.floor((safe - 1) / 10) + 1, title: HUNTER_EVOLUTION_TITLES[stage - 1], layers: Math.min(safe, 10) };
}
/** One saved progression event. `id` is the newest NEW ledger transaction id (or the achievement id), never an array index. */
export interface Pulse { id: string; seq: number; kinds: PulseKind[]; amount: number; reason: string; source: 'study' | 'quest' | 'activity' | 'achievement' | 'other' }

const PRIORITY: HunterState[] = ['rank', 'level', 'achievement', 'quest', 'xp'];
/** Rank > level > achievement > quest > XP. While a pulse is active it wins over focus; otherwise a running (not paused) timer = focus. */
export function hunterState(active: ActiveSession | null, pulse: Pulse | null): HunterState {
  if (pulse) {
    for (const p of PRIORITY) if (pulse.kinds.includes(p as PulseKind)) return p;
    if (pulse.kinds.includes('study') || pulse.kinds.includes('activity')) return 'xp';
  }
  return active && sessionStatus(active) === 'active' ? 'focus' : 'idle';
}
export type SourceLabel = { id: Pulse['source']; label: string };
/** Human label for the source of an XP transaction. Achievement bonuses are never labelled as study effort. */
export function sourceLabel(sourceType: string): string {
  return sourceType === 'study' ? 'Study session' : sourceType === 'quest' ? 'Mission' : sourceType === 'activity' ? 'Hunter record' : sourceType === 'achievement' ? 'Achievement bonus' : 'Other';
}
export const pulseSource = (sourceType: string): Pulse['source'] => (sourceType === 'study' || sourceType === 'quest' || sourceType === 'activity' || sourceType === 'achievement' ? sourceType : 'other');
/** Is this timer visibly "alive" (focus aura / ignition)? Only for an active, un-paused saved session. */
/** Build the pulse for one committed change, or null when nothing was earned. Identity = newest NEW ledger transaction id (else the new achievement id). */
export function buildPulse(prevLog: { id: string }[], nextLog: { id: string; amount: number; reason: string; sourceType: string }[], newAchievementIds: string[], levelGained: boolean, rankGained: boolean, seq: number): Pulse | null {
  const seen = new Set(prevLog.map(t => t.id)); const fresh = nextLog.filter(t => !seen.has(t.id));
  const user = fresh.filter(t => t.sourceType !== 'achievement'); const last = user[user.length - 1] ?? fresh[fresh.length - 1];
  const kinds: PulseKind[] = [];
  if (user.length) { kinds.push('xp'); const st = user[user.length - 1].sourceType; if (st === 'quest' || st === 'study' || st === 'activity') kinds.push(st); }
  if (newAchievementIds.length || fresh.some(t => t.sourceType === 'achievement')) kinds.push('achievement');
  if (levelGained) kinds.push('level'); if (rankGained) kinds.push('rank');
  if (!kinds.length) return null;
  const id = last?.id ?? newAchievementIds[newAchievementIds.length - 1];
  return { id, seq, kinds, amount: user.reduce((a, t) => a + t.amount, 0), reason: (user[user.length - 1] ?? last)?.reason ?? '', source: pulseSource((user[user.length - 1] ?? last)?.sourceType ?? 'other') };
}
export const isFocusing = (a: ActiveSession | null): boolean => !!a && sessionStatus(a) === 'active';
