// Attribute engine. The five attributes are DERIVED from real records every time; nothing is stored, so they can never drift.
//
//   Intellect   XP earned from study sessions + intellect activities (offline study, coding, reading)
//   Discipline  XP earned from quests + discipline activities ("other")
//   Focus       XP from problem solving + 10 points per finished study session of 25+ active minutes
//   Endurance   4 points per active day + 10 points per study session of 90+ active minutes
//   Vitality    XP earned from exercise
//
// XP comes from the XP LEDGER (never refunded), so deleting an activity or quest does not lower an attribute.
// Achievement bonus XP is ignored on purpose: attributes reflect effort, not rewards.
import type { AppData } from './schema';
import { AttributeId, kindOf } from './activities';
import { buildDaily } from './contrib';

export const FOCUS_SESSION_MIN = 25, FOCUS_SESSION_POINTS = 10, ENDURANCE_SESSION_MIN = 90, ENDURANCE_SESSION_POINTS = 10, ENDURANCE_DAY_POINTS = 4;
export interface AttributeDef { id: AttributeId; name: string; blurb: string; how: string; base: number }
/** `base` sets the pace: level = 1 + floor(sqrt(points / base)). Slower-earning attributes get a smaller base so they still move. */
export const ATTRIBUTES: AttributeDef[] = [
  { id: 'intellect', name: 'Intellect', blurb: 'Knowledge gained', how: 'XP from study sessions, offline study, coding and reading.', base: 60 },
  { id: 'discipline', name: 'Discipline', blurb: 'Promises kept', how: 'XP from finished quests and other logged activities.', base: 30 },
  { id: 'focus', name: 'Focus', blurb: 'Depth of attention', how: 'XP from solved problems, plus 10 points per study session of 25+ minutes.', base: 30 },
  { id: 'endurance', name: 'Endurance', blurb: 'Staying power', how: '4 points per active day, plus 10 per study session of 90+ minutes.', base: 30 },
  { id: 'vitality', name: 'Vitality', blurb: 'Body and energy', how: 'XP from exercise.', base: 20 },
];
export const MAX_ATTRIBUTE_LEVEL = 99;
export type AttributePoints = Record<AttributeId, number>;
export const emptyPoints = (): AttributePoints => ({ intellect: 0, discipline: 0, focus: 0, endurance: 0, vitality: 0 });

export function attributePoints(d: AppData, nowMs: number): AttributePoints {
  const p = emptyPoints();
  for (const t of d.state.xpLog) {
    if (t.sourceType === 'study') p.intellect += t.amount;
    else if (t.sourceType === 'quest') p.discipline += t.amount;
    else if (t.sourceType === 'activity') p[kindOf(t.sourceId.split('@')[0]).attribute] += t.amount;
  }
  for (const s of d.timer.sessions) {
    if (s.activeDuration >= FOCUS_SESSION_MIN * 60) p.focus += FOCUS_SESSION_POINTS;
    if (s.activeDuration >= ENDURANCE_SESSION_MIN * 60) p.endurance += ENDURANCE_SESSION_POINTS;
  }
  p.endurance += ENDURANCE_DAY_POINTS * Object.values(buildDaily(d, nowMs)).filter(r => r.active).length;
  return p;
}
export interface AttributeLevel { id: AttributeId; name: string; points: number; level: number; into: number; needed: number; pct: number }
export function attributeLevel(def: AttributeDef, points: number): AttributeLevel {
  const pts = Math.max(0, Math.floor(points));
  const level = Math.min(MAX_ATTRIBUTE_LEVEL, 1 + Math.floor(Math.sqrt(pts / def.base)));
  const from = def.base * (level - 1) ** 2, to = def.base * level ** 2;
  const capped = level >= MAX_ATTRIBUTE_LEVEL;
  return { id: def.id, name: def.name, points: pts, level, into: capped ? to - from : pts - from, needed: to - from, pct: capped ? 100 : Math.min(100, ((pts - from) / (to - from)) * 100) };
}
export function attributeLevels(d: AppData, nowMs: number): AttributeLevel[] {
  const p = attributePoints(d, nowMs);
  return ATTRIBUTES.map(def => attributeLevel(def, p[def.id]));
}
