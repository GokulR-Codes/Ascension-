// Detects what changed between two versions of the data, so the UI can celebrate (toasts, level-up, rank-up).
import { levelInfo, totalXP, rankFor } from './engine';
import { achievementById, Tier } from './achievements';
import type { AppData } from './schema';

export type ProgressEvent =
  | { kind: 'xp'; amount: number }
  | { kind: 'level'; from: number; to: number; rank: string }
  | { kind: 'rank'; from: string; to: string; rankName: string }
  | { kind: 'achievement'; id: string; name: string; tier: Tier };
export function detectProgress(prev: AppData, next: AppData): ProgressEvent[] {
  const a = totalXP(prev.state.xpLog), b = totalXP(next.state.xpLog);
  const out: ProgressEvent[] = [];
  const had = new Set(prev.achievements.map(x => x.id));
  const gained = next.achievements.filter(x => !had.has(x.id)).flatMap(x => { const def = achievementById(x.id); return def ? [{ kind: 'achievement' as const, id: def.id, name: def.name, tier: def.tier }] : []; });
  if (b <= a) return gained;
  // The XP toast reports what the user's own action earned; achievement bonuses are announced by their own event.
  const seen = new Set(prev.state.xpLog.map(t => t.id));
  const bonus = next.state.xpLog.filter(t => !seen.has(t.id) && t.sourceType === 'achievement').reduce((sum, t) => sum + t.amount, 0);
  if (b - a - bonus > 0) out.push({ kind: 'xp', amount: b - a - bonus });
  const la = levelInfo(a).level, lb = levelInfo(b).level;
  if (lb > la) {
    out.push({ kind: 'level', from: la, to: lb, rank: rankFor(lb).name });
    const ra = rankFor(la), rb = rankFor(lb);
    if (ra.id !== rb.id) out.push({ kind: 'rank', from: ra.id, to: rb.id, rankName: rb.name });
  }
  return [...out, ...gained];
}
