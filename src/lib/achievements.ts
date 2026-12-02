// Achievement engine. Every achievement is "value(stats) >= target", where stats are DERIVED from real records
// (sessions, activities, quest completions, the XP ledger). Unlocking is permanent: once unlocked, deleting the records
// that earned it never takes it back, and the bonus XP is paid once through awardXP (sourceType "achievement").
import type { AppData } from './schema';
import { RANKS, levelInfo, totalXP } from './engine';
import { MIN_MS, dayKey, diffDays } from './dates';
import { buildDaily, computeStreaks } from './contrib';
import { attributeLevels } from './attributes';

export type Tier = 'bronze' | 'silver' | 'gold' | 'platinum';
export const TIERS: Tier[] = ['bronze', 'silver', 'gold', 'platinum'];
export const TIER_XP: Record<Tier, number> = { bronze: 25, silver: 60, gold: 150, platinum: 400 };
export type AchievementCategory = 'study' | 'quests' | 'consistency' | 'growth' | 'explorer';
export const CATEGORIES: { id: AchievementCategory; name: string }[] = [
  { id: 'study', name: 'Study' }, { id: 'quests', name: 'Quests' }, { id: 'consistency', name: 'Consistency' }, { id: 'growth', name: 'Growth' }, { id: 'explorer', name: 'Explorer' },
];

export interface Stats {
  totalXp: number; level: number; rankIndex: number;
  studyHours: number; sessions: number; longestSessionMin: number; longestDayStudyMin: number; goalDays: number; categoriesUsed: number; earlySessions: number; nightSessions: number;
  questsDone: number; questsHardPlus: number; questsElitePlus: number; questsLegendary: number; maxQuestsInDay: number; maxRepeats: number;
  activities: number; problems: number; exerciseMin: number; readingMin: number; codingMin: number;
  streakLongest: number; streakCurrent: number; activeDays: number; comebacks: number;
  minAttributeLevel: number; maxAttributeLevel: number; backups: number;
}
export const COMEBACK_GAP_DAYS = 7, EARLY_HOUR = 7, NIGHT_FROM = 23, NIGHT_TO = 4;
/** A session shorter than this pays no XP (see computeStudyXp), so it does not count toward any achievement either. */
export const MIN_COUNTED_SESSION_SEC = 60;

/** Everything the catalog measures, computed in one pass over the data. */
export function computeStats(d: AppData, nowMs: number): Stats {
  const daily = buildDaily(d, nowMs); const todayKey = dayKey(nowMs);
  const days = Object.values(daily); const st = computeStreaks(daily, todayKey);
  const active = days.filter(r => r.active).map(r => r.date).sort();
  let comebacks = 0; for (let i = 1; i < active.length; i++) if (diffDays(active[i - 1], active[i]) - 1 >= COMEBACK_GAP_DAYS) comebacks++;
  const goalMs = d.settings.dailyGoalMinutes * MIN_MS;
  const sumKind = (id: string) => d.activities.filter(a => a.kind === id).reduce((s, a) => s + a.value, 0);
  const comp = d.state.completions; const perDay: Record<string, number> = {}, perQuest: Record<string, number> = {};
  for (const c of comp) { perDay[c.date] = (perDay[c.date] ?? 0) + 1; perQuest[c.questId] = (perQuest[c.questId] ?? 0) + 1; }
  const hour = (iso: string) => new Date(iso).getHours();
  const sessions = d.timer.sessions.filter(s => s.activeDuration >= MIN_COUNTED_SESSION_SEC);
  const attrs = attributeLevels(d, nowMs).map(a => a.level);
  const total = totalXP(d.state.xpLog); const level = levelInfo(total).level;
  const rankId = [...RANKS].reverse().find(r => level >= r.min)!.id;
  return {
    totalXp: total, level, rankIndex: RANKS.findIndex(r => r.id === rankId),
    studyHours: days.reduce((s, r) => s + r.studyMs, 0) / 3_600_000, sessions: sessions.length,
    longestSessionMin: Math.max(0, ...sessions.map(s => s.activeDuration / 60)),
    longestDayStudyMin: Math.max(0, ...days.map(r => r.studyMs / MIN_MS)),
    goalDays: days.filter(r => r.studyMs >= goalMs).length,
    categoriesUsed: new Set(sessions.map(s => s.categoryId)).size,
    earlySessions: sessions.filter(s => hour(s.startTime) < EARLY_HOUR).length,
    nightSessions: sessions.filter(s => hour(s.startTime) >= NIGHT_FROM || hour(s.startTime) < NIGHT_TO).length,
    questsDone: comp.length, questsHardPlus: comp.filter(c => ['HARD', 'ELITE', 'LEGENDARY'].includes(c.difficulty)).length,
    questsElitePlus: comp.filter(c => c.difficulty === 'ELITE' || c.difficulty === 'LEGENDARY').length, questsLegendary: comp.filter(c => c.difficulty === 'LEGENDARY').length,
    maxQuestsInDay: Math.max(0, ...Object.values(perDay)), maxRepeats: Math.max(0, ...Object.values(perQuest)),
    activities: d.activities.length, problems: sumKind('problems'), exerciseMin: sumKind('exercise'), readingMin: sumKind('reading'), codingMin: sumKind('coding'),
    streakLongest: Math.max(st.longest, st.current), streakCurrent: st.current, activeDays: st.activeDays, comebacks,
    minAttributeLevel: Math.min(...attrs), maxAttributeLevel: Math.max(...attrs), backups: d.meta.lastBackupAt ? 1 : 0,
  };
}

export interface AchievementDef { id: string; name: string; desc: string; category: AchievementCategory; tier: Tier; target: number; unit: string; value: (s: Stats) => number; hidden?: boolean }
const A = (id: string, name: string, desc: string, category: AchievementCategory, tier: Tier, target: number, unit: string, value: (s: Stats) => number, hidden = false): AchievementDef => ({ id, name, desc, category, tier, target, unit, value, hidden });

export const ACHIEVEMENTS: AchievementDef[] = [
  // study
  A('first-focus', 'First Focus', 'Finish your first study session.', 'study', 'bronze', 1, 'sessions', s => s.sessions),
  A('hours-1', 'The First Hour', 'Study for 1 hour in total.', 'study', 'bronze', 1, 'hours', s => s.studyHours),
  A('hours-10', 'Ten Hour Trial', 'Study for 10 hours in total.', 'study', 'bronze', 10, 'hours', s => s.studyHours),
  A('hours-50', 'Fifty Hour Forge', 'Study for 50 hours in total.', 'study', 'silver', 50, 'hours', s => s.studyHours),
  A('hours-100', 'Century of Hours', 'Study for 100 hours in total.', 'study', 'gold', 100, 'hours', s => s.studyHours),
  A('hours-500', 'Half a Thousand', 'Study for 500 hours in total.', 'study', 'platinum', 500, 'hours', s => s.studyHours),
  A('deep-dive', 'Deep Dive', 'Finish one study session of 2 hours or more.', 'study', 'silver', 120, 'min', s => s.longestSessionMin),
  A('marathon-mind', 'Marathon Mind', 'Study 6 hours or more in a single day.', 'study', 'gold', 360, 'min', s => s.longestDayStudyMin),
  A('goal-1', 'Goal Getter', 'Reach your daily study goal once.', 'study', 'bronze', 1, 'days', s => s.goalDays),
  A('goal-20', 'Goal Habit', 'Reach your daily study goal on 20 days.', 'study', 'silver', 20, 'days', s => s.goalDays),
  A('goal-100', 'Goal Machine', 'Reach your daily study goal on 100 days.', 'study', 'gold', 100, 'days', s => s.goalDays),
  // quests
  A('quest-1', 'First Blood', 'Complete your first quest.', 'quests', 'bronze', 1, 'quests', s => s.questsDone),
  A('quest-10', 'Quest Runner', 'Complete 10 quests.', 'quests', 'bronze', 10, 'quests', s => s.questsDone),
  A('quest-50', 'Quest Veteran', 'Complete 50 quests.', 'quests', 'silver', 50, 'quests', s => s.questsDone),
  A('quest-200', 'Quest Legend', 'Complete 200 quests.', 'quests', 'gold', 200, 'quests', s => s.questsDone),
  A('hard-5', 'Hard Hunter', 'Complete 5 quests of Hard difficulty or above.', 'quests', 'silver', 5, 'quests', s => s.questsHardPlus),
  A('elite-1', 'Elite Slayer', 'Complete an Elite or Legendary quest.', 'quests', 'silver', 1, 'quests', s => s.questsElitePlus),
  A('legendary-1', 'Legendary Deed', 'Complete a Legendary quest.', 'quests', 'gold', 1, 'quests', s => s.questsLegendary),
  A('clean-sweep', 'Clean Sweep', 'Complete 5 quests in a single day.', 'quests', 'silver', 5, 'quests', s => s.maxQuestsInDay),
  A('habit-7', 'Creature of Habit', 'Complete the same repeating quest 7 times.', 'quests', 'silver', 7, 'times', s => s.maxRepeats),
  A('habit-30', 'Ritual', 'Complete the same repeating quest 30 times.', 'quests', 'gold', 30, 'times', s => s.maxRepeats),
  // consistency
  A('streak-3', 'Spark', 'Reach a 3-day streak.', 'consistency', 'bronze', 3, 'days', s => s.streakLongest),
  A('streak-7', 'Full Week', 'Reach a 7-day streak.', 'consistency', 'silver', 7, 'days', s => s.streakLongest),
  A('streak-14', 'Fortnight', 'Reach a 14-day streak.', 'consistency', 'silver', 14, 'days', s => s.streakLongest),
  A('streak-30', 'Unbroken Month', 'Reach a 30-day streak.', 'consistency', 'gold', 30, 'days', s => s.streakLongest),
  A('streak-100', 'Hundred Day Flame', 'Reach a 100-day streak.', 'consistency', 'platinum', 100, 'days', s => s.streakLongest),
  A('active-30', 'Thirty Days Lit', 'Be active on 30 different days.', 'consistency', 'silver', 30, 'days', s => s.activeDays),
  A('active-100', 'Hundred Days Lit', 'Be active on 100 different days.', 'consistency', 'gold', 100, 'days', s => s.activeDays),
  A('comeback', 'Back in the Fight', 'Return after a break of 7 days or more.', 'consistency', 'bronze', 1, 'returns', s => s.comebacks),
  // growth
  A('level-5', 'Initiate', `Reach level ${RANKS[1].min} and rank ${RANKS[1].id}.`, 'growth', 'bronze', RANKS[1].min, 'level', s => s.level),
  A('level-10', 'Disciplined', `Reach level ${RANKS[2].min} and rank ${RANKS[2].id}.`, 'growth', 'silver', RANKS[2].min, 'level', s => s.level),
  A('level-20', 'Advanced', `Reach level ${RANKS[3].min} and rank ${RANKS[3].id}.`, 'growth', 'gold', RANKS[3].min, 'level', s => s.level),
  A('level-50', 'Master', `Reach level ${RANKS[5].min} and rank ${RANKS[5].id}.`, 'growth', 'platinum', RANKS[5].min, 'level', s => s.level),
  A('xp-5000', 'Five Thousand', 'Earn 5,000 XP in total.', 'growth', 'silver', 5000, 'XP', s => s.totalXp),
  A('rounded', 'Well Rounded', 'Raise every attribute to level 3.', 'growth', 'gold', 3, 'level', s => s.minAttributeLevel),
  A('specialist', 'Specialist', 'Raise one attribute to level 10.', 'growth', 'gold', 10, 'level', s => s.maxAttributeLevel),
  // explorer
  A('log-1', 'Field Notes', 'Log your first activity.', 'explorer', 'bronze', 1, 'activities', s => s.activities),
  A('log-50', 'Logbook', 'Log 50 activities.', 'explorer', 'silver', 50, 'activities', s => s.activities),
  A('problems-100', 'Problem Slayer', 'Solve 100 problems.', 'explorer', 'silver', 100, 'problems', s => s.problems),
  A('problems-1000', 'Problem Hoard', 'Solve 1,000 problems.', 'explorer', 'gold', 1000, 'problems', s => s.problems),
  A('iron-body', 'Iron Body', 'Exercise for 10 hours in total.', 'explorer', 'silver', 600, 'min', s => s.exerciseMin),
  A('bookworm', 'Bookworm', 'Read for 20 hours in total.', 'explorer', 'silver', 1200, 'min', s => s.readingMin),
  A('builder', 'Builder', 'Code or build for 50 hours in total.', 'explorer', 'gold', 3000, 'min', s => s.codingMin),
  A('polymath', 'Polymath', 'Study in 5 different categories.', 'explorer', 'silver', 5, 'categories', s => s.categoriesUsed),
  A('safe-keeper', 'Safe Keeper', 'Export a backup of your data.', 'explorer', 'bronze', 1, 'backups', s => s.backups),
  A('dawn-patrol', 'Dawn Patrol', `Start 5 study sessions before ${EARLY_HOUR} AM.`, 'explorer', 'silver', 5, 'sessions', s => s.earlySessions, true),
  A('night-owl', 'Night Owl', 'Start 5 study sessions late at night (11 PM to 4 AM).', 'explorer', 'silver', 5, 'sessions', s => s.nightSessions, true),
];
export const achievementById = (id: string) => ACHIEVEMENTS.find(a => a.id === id);

/** `current` is the raw measured value (can exceed `target`). `earned` = target reached; it is recorded as unlocked by settle(). */
export interface AchievementProgress { def: AchievementDef; current: number; target: number; pct: number; unlockedAt: string | null; earned: boolean }
export function achievementProgress(d: AppData, nowMs: number, stats: Stats = computeStats(d, nowMs)): AchievementProgress[] {
  const got = new Map(d.achievements.map(a => [a.id, a.unlockedAt]));
  return ACHIEVEMENTS.map(def => { const cur = def.value(stats); const unlockedAt = got.get(def.id) ?? null; return { def, current: cur, target: def.target, pct: unlockedAt ? 100 : Math.min(99.9, (cur / def.target) * 100), unlockedAt, earned: cur >= def.target }; });
}
/** Ids that are earned right now but not yet recorded as unlocked. */
export function newlyEarned(d: AppData, nowMs: number): AchievementDef[] {
  const have = new Set(d.achievements.map(a => a.id)); const s = computeStats(d, nowMs);
  return ACHIEVEMENTS.filter(a => !have.has(a.id) && a.value(s) >= a.target);
}
