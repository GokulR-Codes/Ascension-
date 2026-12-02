// Progression "settle" step. After any change to the data, settle() (1) unlocks every achievement that is now earned and pays its
// bonus XP once, and (2) writes inbox notices for level-ups, rank-ups, achievements and streak milestones.
// It is pure, returns the SAME object when nothing changed, and is idempotent: settling twice equals settling once.
import type { AppData, Notice, UnlockedAchievement } from './schema';
import { awardXP, levelInfo, totalXP, rankFor } from './engine';
import { ACHIEVEMENTS, TIER_XP, newlyEarned } from './achievements';
import { buildDaily, computeStreaks } from './contrib';
import { STREAK_MILESTONES } from './motivation';
import { dayKey } from './dates';

export const MAX_NOTICES = 300, MAX_SETTLE_ROUNDS = 6;
const notice = (id: string, kind: Notice['kind'], at: string, text: string): Notice => ({ id, at, kind, text, read: false });

/** Unlock earned achievements, repeating while their bonus XP unlocks more (level achievements). Stops after MAX_SETTLE_ROUNDS. */
export function unlockAchievements(d: AppData, nowIso: string): { data: AppData; unlocked: string[] } {
  const nowMs = Date.parse(nowIso); let cur = d; const unlocked: string[] = [];
  for (let i = 0; i < MAX_SETTLE_ROUNDS; i++) {
    const fresh = newlyEarned(cur, nowMs); if (!fresh.length) break;
    let log = cur.state.xpLog; const got: UnlockedAchievement[] = [];
    for (const a of fresh) { log = awardXP(log, { amount: TIER_XP[a.tier], reason: `Achievement: ${a.name}`, sourceType: 'achievement', sourceId: a.id, timestamp: nowIso }).log; got.push({ id: a.id, unlockedAt: nowIso }); unlocked.push(a.id); }
    cur = { ...cur, achievements: [...cur.achievements, ...got], state: { ...cur.state, xpLog: log } };
  }
  return { data: cur, unlocked };
}
const streakNow = (d: AppData, nowMs: number) => computeStreaks(buildDaily(d, nowMs), dayKey(nowMs));

/** `prev` is the data before the user's action, `next` is the data after it. Returns `next` plus unlocks and notices. */
export function settle(prev: AppData, next: AppData, nowIso: string = new Date().toISOString()): AppData {
  const nowMs = Date.parse(nowIso);
  const { data, unlocked } = unlockAchievements(next, nowIso);
  const add: Notice[] = []; const have = new Set(data.notices.map(n => n.id));
  const push = (n: Notice) => { if (!have.has(n.id)) { have.add(n.id); add.push(n); } };
  // level + rank (only when the level actually rose between prev and now)
  const a = levelInfo(totalXP(prev.state.xpLog)).level, b = levelInfo(totalXP(data.state.xpLog)).level;
  if (b > a) {
    for (let l = Math.max(a + 1, b - 4); l <= b; l++) push(notice(`level:${l}`, 'level', nowIso, `You reached level ${l}.`));
    const ra = rankFor(a), rb = rankFor(b); if (ra.id !== rb.id) push(notice(`rank:${rb.id}`, 'rank', nowIso, `Rank up. You are now rank ${rb.id}, ${rb.name}.`));
  }
  for (const id of unlocked) { const def = ACHIEVEMENTS.find(x => x.id === id)!; push(notice(`achievement:${id}`, 'achievement', nowIso, `Achievement unlocked: ${def.name}. ${def.desc} (+${TIER_XP[def.tier]} XP)`)); }
  // streak milestones: only when the streak crosses one between prev and now
  if (data !== prev) {
    const sp = streakNow(prev, nowMs), sn = streakNow(data, nowMs);
    for (const m of STREAK_MILESTONES) if (sp.current < m && sn.current >= m) push(notice(`streak:${m}:${sn.currentStart ?? ''}`, 'streak', nowIso, `${m}-day streak. Keep it alive.`));
  }
  if (!unlocked.length && !add.length) return data === next ? next : data;
  let notices = [...data.notices, ...add];
  if (notices.length > MAX_NOTICES) { const read = notices.filter(n => n.read); const drop = new Set(read.slice(0, notices.length - MAX_NOTICES).map(n => n.id)); notices = notices.filter(n => !drop.has(n.id)); notices = notices.slice(-MAX_NOTICES); }
  return { ...data, notices };
}
/** Boot / tab-return pass: no user action, so no level or streak notices, only achievements that are already earned. */
export const settleInPlace = (d: AppData, nowIso: string = new Date().toISOString()): AppData => settle(d, d, nowIso);
