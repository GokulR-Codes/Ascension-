// Motivational triggers. Pure and deterministic: the same data at the same moment always gives the same nudges.
// Every nudge is tied to a real fact in the user's records (a streak, a deadline, a goal, a level), never a random pep talk.
import type { AppData } from './schema';
import { levelInfo, totalXP, dueState } from './engine';
import { buildDaily, computeStreaks } from './contrib';
import { achievementProgress, computeStats } from './achievements';
import { dayKey, diffDays, MIN_MS } from './dates';

export type NudgeTone = 'warn' | 'push' | 'good' | 'info';
export interface Nudge { id: string; tone: NudgeTone; title: string; text: string; href?: string; cta?: string; priority: number }
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 200, 365] as const;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const remainingText = (rem: number, unit: string) => (unit === 'hours' ? `${(Math.ceil(rem * 10) / 10).toFixed(1)} hours` : `${Math.ceil(rem)} ${unit}`);

export function motivationFor(d: AppData, nowMs: number, max = 3): Nudge[] {
  if (!d.settings.motivation) return [];
  const today = dayKey(nowMs); const out: Nudge[] = [];
  const hasAnything = d.state.xpLog.length + d.timer.sessions.length + d.state.quests.length + d.activities.length > 0 || !!d.timer.active;
  if (!hasAnything) return [{ id: 'begin', tone: 'push', title: 'Begin your ascension', text: 'Start a study session or add a first quest. Every minute and every quest earns XP.', href: '/study', cta: 'Start studying', priority: 100 }];

  const daily = buildDaily(d, nowMs); const st = computeStreaks(daily, today); const todayRec = daily[today];
  const open = d.state.quests.filter(q => q.status === 'open');
  const overdue = open.filter(q => dueState(q, today) === 'overdue'), dueToday = open.filter(q => dueState(q, today) === 'today');
  if (overdue.length) out.push({ id: 'overdue', tone: 'warn', title: `${plural(overdue.length, 'mission')} overdue`, text: `"${overdue[0].title}"${overdue.length > 1 ? ` and ${overdue.length - 1} more` : ''} passed ${overdue.length > 1 ? 'their' : 'its'} deadline. Finish or reschedule.`, href: '/quests', cta: 'Open quests', priority: 90 });
  if (dueToday.length) out.push({ id: 'due-today', tone: 'push', title: `${plural(dueToday.length, 'mission')} due today`, text: dueToday.slice(0, 2).map(q => `"${q.title}"`).join(' and ') + (dueToday.length > 2 ? ` and ${dueToday.length - 2} more` : '') + '.', href: '/quests', cta: 'Open quests', priority: 70 });

  const todayActive = !!todayRec?.active;
  if (st.atRisk) { const hrs = Math.max(1, Math.ceil((new Date(new Date(nowMs).getFullYear(), new Date(nowMs).getMonth(), new Date(nowMs).getDate() + 1).getTime() - nowMs) / 3_600_000)); out.push({ id: 'streak-risk', tone: 'warn', title: `Your ${st.current}-day streak ends in about ${plural(hrs, 'hour')}`, text: 'Five minutes of study, one logged activity or one finished quest keeps it alive.', href: '/study', cta: 'Study now', priority: 85 }); }
  else if (st.current > 0) { const next = STREAK_MILESTONES.find(m => m > st.current); if (next && next - st.current <= 2 && todayActive) out.push({ id: 'streak-near', tone: 'info', title: `${plural(next - st.current, 'day')} to a ${next}-day streak`, text: `You are on ${st.current}. Come back ${next - st.current === 1 ? 'tomorrow' : 'for two more days'} to reach ${next}.`, priority: 45 }); }

  if (st.lastActive && !todayActive && diffDays(st.lastActive, today) >= 3) out.push({ id: 'welcome-back', tone: 'push', title: 'Welcome back', text: `It has been ${plural(diffDays(st.lastActive, today), 'day')}. Start small: ten focused minutes restart the streak.`, href: '/study', cta: 'Start 10 minutes', priority: 80 });

  const goalMin = d.settings.dailyGoalMinutes; const studiedMin = Math.floor((todayRec?.studyMs ?? 0) / MIN_MS);
  if (studiedMin >= goalMin) out.push({ id: 'goal-done', tone: 'good', title: 'Daily goal reached', text: `${studiedMin} of ${goalMin} minutes studied today. Anything more is a bonus.`, priority: 40 });
  else if (!st.atRisk || studiedMin > 0) out.push({ id: 'goal', tone: 'push', title: studiedMin === 0 ? `Today's goal: ${goalMin} minutes` : `${goalMin - studiedMin} minutes to today's goal`, text: studiedMin === 0 ? 'No study logged yet today.' : `${studiedMin} of ${goalMin} minutes done.`, href: '/study', cta: 'Study', priority: 60 });

  const li = levelInfo(totalXP(d.state.xpLog)); const rem = li.xpNeeded - li.xpInto;
  if (rem <= Math.max(20, li.xpNeeded * 0.15)) out.push({ id: 'level-near', tone: 'good', title: `${rem} XP to level ${li.level + 1}`, text: 'One more session or quest should do it.', priority: 65 });

  const near = achievementProgress(d, nowMs, computeStats(d, nowMs)).filter(a => !a.unlockedAt && !a.earned && !a.def.hidden && a.pct >= 80).sort((a, b) => b.pct - a.pct)[0];
  if (near) out.push({ id: `ach-${near.def.id}`, tone: 'info', title: `Close to "${near.def.name}"`, text: `${remainingText(near.target - near.current, near.def.unit)} to go. ${near.def.desc}`, href: '/achievements', cta: 'See achievements', priority: 50 });
  return out.sort((a, b) => b.priority - a.priority).slice(0, max);
}
