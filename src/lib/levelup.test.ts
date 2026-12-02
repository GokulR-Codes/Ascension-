import { describe, expect, it } from 'vitest';
import { crossesLevelUpMilestone, levelUpVoiceLine } from './levelup';
import { createSpeaker, SpeechEnv } from './speech';

describe('level-up cinematic content', () => {
  it('marks first crossings of levels 5, 10 and 25 as milestones', () => {
    expect(crossesLevelUpMilestone(4, 5)).toBe(true);
    expect(crossesLevelUpMilestone(8, 11)).toBe(true);
    expect(crossesLevelUpMilestone(24, 25)).toBe(true);
    expect(crossesLevelUpMilestone(5, 6)).toBe(false);
    expect(crossesLevelUpMilestone(1, 4)).toBe(false);
  });
  it('personalizes the voiced line and sends it through the speech engine', async () => {
    const line = levelUpVoiceLine('Ada', 5); const spoken: string[] = [];
    const env: SpeechEnv = {
      available: () => true,
      voices: () => [{ name: 'Natural Test Voice', lang: 'en-US', localService: true, default: true }],
      hasGesture: () => true,
      onGesture: () => () => {},
      cancel: () => {},
      speakChunk: async text => { spoken.push(text); return true; },
    };
    const result = await createSpeaker(env).speak(line, { lang: 'en-US', volume: 0.8 }).done;
    expect(line).toBe('Ada, you reached level 5. Your focus is stronger now.');
    expect(result).toBe('spoken'); expect(spoken).toEqual([line]);
  });
  it('uses a safe fallback name and level for malformed presentation input', () => {
    expect(levelUpVoiceLine('  ', Number.NaN)).toBe('Hunter, you reached level 1. Your focus is stronger now.');
  });
});
