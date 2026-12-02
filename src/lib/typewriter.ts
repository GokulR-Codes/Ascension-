// Typewriter reveal maths for the caption window (pure, tested). Counts characters, not UTF-16 units, so emoji and kana are never split.
export const chars = (text: string): string[] => Array.from(text);
/** How many characters are visible `elapsedMs` into a reveal that should finish at `totalMs`. */
export function revealCount(length: number, elapsedMs: number, totalMs: number): number {
  if (length <= 0) return 0; if (!(totalMs > 0) || !Number.isFinite(totalMs)) return length;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return Math.min(length, Math.floor((elapsedMs / totalMs) * length));
}
/** Typewriter pace: cap the reveal so long lines are not painfully slow and short ones are not instant. */
export const typeMs = (length: number, spokenMs?: number): number => Math.min(9000, Math.max(300, spokenMs ? spokenMs * 0.9 : length * 32));
