import { describe, it, expect } from 'vitest';
import { cueFor, clampVolume, playCue } from './sound';
import { NOTICE_KINDS, defaultSettings } from './settings';

describe('sound cues', () => {
  it('sound is OFF by default', () => { expect(defaultSettings().sound.enabled).toBe(false); });
  it('celebration kinds have ordered, bounded notes; quiet kinds have none', () => {
    for (const k of ['xp', 'quest', 'level', 'rank', 'achievement', 'streak'] as const) { const c = cueFor(k); expect(c.length).toBeGreaterThan(0); for (const n of c) { expect(n.freq).toBeGreaterThan(100); expect(n.freq).toBeLessThan(2000); expect(n.dur).toBeGreaterThan(0); expect(n.at).toBeGreaterThanOrEqual(0); } expect(c.map(n => n.at)).toEqual([...c.map(n => n.at)].sort((a, b) => a - b)); }
    for (const k of NOTICE_KINDS.filter(k => ['backup', 'system'].includes(k))) expect(cueFor(k)).toEqual([]);
    expect(cueFor('level').length).toBeGreaterThan(cueFor('xp').length);
  });
  it('clamps the volume and never throws without WebAudio', () => { expect(clampVolume(2)).toBe(1); expect(clampVolume(-1)).toBe(0); expect(clampVolume(NaN)).toBe(0); expect(() => playCue('level', 0.5)).not.toThrow(); });
});
