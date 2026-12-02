export const LEVEL_UP_MILESTONES = [5, 10, 25] as const;

export function crossesLevelUpMilestone(from: number, to: number): boolean {
  return LEVEL_UP_MILESTONES.some(level => from < level && to >= level);
}

export function levelUpVoiceLine(name: string, level: number): string {
  const who = name.trim().slice(0, 40) || 'Hunter';
  const reached = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return `${who}, you reached level ${reached}. Your focus is stronger now.`;
}
