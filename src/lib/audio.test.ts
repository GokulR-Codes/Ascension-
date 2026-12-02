import { describe, it, expect } from 'vitest';
import { SFX, SFX_KINDS, VOICE_MIN_VOLUME, channelVolume, sfxKindFor, playSfx, INTERACTIVE_SELECTOR } from './audio';
import { defaultSettings, parseSettings } from './settings';
import { LEVEL_UP_LAYERS, MILESTONE_LEVEL_UP_LAYERS, playLevelUpCinematic } from './audio';

const withAudio = (a: object, sound: object = {}) => { const s = defaultSettings(); return { ...s, sound: { ...s.sound, ...sound }, audio: { ...s.audio, ...a } }; };
describe('channelVolume', () => {
  it('defaults: click sfx and voice on at master 0.8, reward cues stay OFF (original opt-in)', () => {
    const s = defaultSettings(); expect(channelVolume(s, 'sfx')).toBeCloseTo(0.8); expect(channelVolume(s, 'voice')).toBeCloseTo(0.8); expect(channelVolume(s, 'cue')).toBe(0);
  });
  it('global mute silences cues, SFX and music but NEVER the voice-over', () => {
    const s = withAudio({ muted: true }, { enabled: true }); for (const c of ['cue', 'sfx', 'music'] as const) expect(channelVolume(s, c)).toBe(0);
    expect(channelVolume(s, 'voice')).toBeGreaterThanOrEqual(VOICE_MIN_VOLUME);
  });
  it('voice-over is mandatory: no flag, mute, zero or non-finite master can silence it', () => {
    for (const a of [{ voice: false }, { muted: true }, { voice: false, muted: true }]) expect(channelVolume(withAudio(a), 'voice')).toBeCloseTo(0.8);   // follows master, untouched by the old flags
    for (const a of [{ master: 0 }, { master: NaN }, { voice: false, muted: true, master: 0 }]) expect(channelVolume(withAudio(a), 'voice')).toBe(VOICE_MIN_VOLUME);   // master can only reach the floor
    expect(channelVolume(withAudio({ master: 1 }), 'voice')).toBe(1); expect(channelVolume(withAudio({ master: 0.6 }), 'voice')).toBeCloseTo(0.6);
  });
  it('an old save with audio.voice === false is upgraded to voice on', () => { expect(parseSettings({ audio: { voice: false } }).audio.voice).toBe(true); expect(parseSettings({}).audio.voice).toBe(true); });
  it('master multiplies; per-channel switches apply; cue/music keep sound.volume', () => {
    const s = withAudio({ master: 0.5, sfx: false, music: true }, { enabled: true, volume: 0.4 });
    expect(channelVolume(s, 'sfx')).toBe(0); expect(channelVolume(s, 'cue')).toBeCloseTo(0.2); expect(channelVolume(s, 'music')).toBeCloseTo(0.2);
    expect(channelVolume(withAudio({ music: false }), 'music')).toBe(0);
  });
  it('non-finite master is treated as silent', () => { expect(channelVolume(withAudio({ master: NaN }), 'sfx')).toBe(0); });
});
describe('SFX definitions', () => {
  it('four distinct kinds, each short and in audible range', () => {
    expect(SFX_KINDS.sort()).toEqual(['confirm', 'error', 'pop', 'tick']);
    for (const k of SFX_KINDS) { expect(SFX[k].length).toBeGreaterThan(0); for (const v of SFX[k]) { expect(v.from).toBeGreaterThan(80); expect(v.to).toBeGreaterThan(80); expect(v.from).toBeLessThan(4000); expect(v.at + v.dur).toBeLessThan(0.3); expect(v.gain).toBeGreaterThan(0); expect(v.gain).toBeLessThanOrEqual(1); } }
  });
  it('playSfx never throws and plays nothing without WebAudio or at zero volume', () => { expect(playSfx('pop', 0.8)).toBe(false); expect(playSfx('pop', 0)).toBe(false); expect(playSfx('pop', NaN)).toBe(false); });
});
describe('sfxKindFor', () => {
  const b = (o: object) => sfxKindFor({ tag: 'BUTTON', ...o });
  it('plain buttons pop; affirmative confirm; destructive/cancel error', () => {
    expect(b({ text: 'Open gate' })).toBe('pop'); expect(b({ text: 'Save changes' })).toBe('confirm'); expect(b({ text: 'Add quest' })).toBe('confirm'); expect(b({ type: 'submit', text: 'Go' })).toBe('confirm');
    expect(b({ text: 'Delete' })).toBe('error'); expect(b({ text: 'Cancel' })).toBe('error'); expect(b({ className: 'ghost danger', text: 'Wipe' })).toBe('error'); expect(b({ text: 'Reset to fresh start' })).toBe('error');
  });
  it('toggles, tabs, switches, disclosures and links tick', () => {
    expect(b({ pressed: true, text: 'Focus mode' })).toBe('tick'); expect(b({ expanded: false, text: 'Quick actions' })).toBe('tick'); expect(b({ role: 'tab' })).toBe('tick');
    expect(sfxKindFor({ tag: 'A', hasHref: true })).toBe('tick'); expect(sfxKindFor({ tag: 'INPUT', type: 'checkbox' })).toBe('tick'); expect(sfxKindFor({ tag: 'INPUT', type: 'radio' })).toBe('tick'); expect(sfxKindFor({ tag: 'SUMMARY' })).toBe('tick');
  });
  it('toggle state wins over wording (a pressed "Stop" toggle ticks)', () => { expect(b({ pressed: true, text: 'Stop' })).toBe('tick'); });
  it('text fields, selects, labels, disabled controls and non-interactive elements are silent', () => {
    for (const d of [{ tag: 'INPUT', type: 'text' }, { tag: 'INPUT', type: 'number' }, { tag: 'INPUT', type: 'range' }, { tag: 'SELECT' }, { tag: 'TEXTAREA' }, { tag: 'LABEL' }, { tag: 'DIV' }, { tag: 'BUTTON', disabled: true, text: 'Save' }]) expect(sfxKindFor(d)).toBeNull();
  });
  it('data-sfx overrides: a valid kind forces it, "none" and unknown values mute', () => {
    expect(b({ sfx: 'error', text: 'Save' })).toBe('error'); expect(b({ sfx: 'none' })).toBeNull(); expect(b({ sfx: 'bogus' })).toBeNull(); expect(sfxKindFor({ tag: 'DIV', sfx: 'pop' })).toBe('pop');
  });
  it('the interactive selector covers the elements classified above', () => { for (const x of ['button', 'a[href]', 'input', 'summary', '[role=tab]', '[data-sfx]']) expect(INTERACTIVE_SELECTOR).toContain(x); });
});
describe('audio settings parsing', () => {
  it('old saves without `audio` get defaults; sound is untouched', () => { const s = parseSettings({ sound: { enabled: true, volume: 0.9 } }); expect(s.audio).toEqual(defaultSettings().audio); expect(s.sound).toEqual({ enabled: true, volume: 0.9 }); });
  it('clamps and rejects bad values; round-trips', () => {
    const s = parseSettings({ audio: { muted: 'yes', master: 7, voiceRate: 0.1, voiceName: 5, sfx: false, clickFx: false, music: false, voice: false } });
    expect(s.audio).toEqual({ muted: false, master: 1, sfx: false, voice: true, voiceName: '', voiceRate: 0.7, music: false, clickFx: false });
    expect(parseSettings(s)).toEqual(s); expect(parseSettings({ audio: { voiceName: 'x'.repeat(500) } }).audio.voiceName.length).toBe(200);
  });
  it('survives junk', () => { for (const j of [null, 5, 'x', [], { audio: null }, { audio: 3 }]) expect(parseSettings(j).audio).toEqual(defaultSettings().audio); });
});
describe('level-up synthesis', () => {
  it('has charge, impact, chime and sparkle layers, with a larger milestone variation', () => {
    expect(LEVEL_UP_LAYERS.map(x => x.part)).toEqual(['charge', 'hit', 'chime', 'sparkle']);
    expect(MILESTONE_LEVEL_UP_LAYERS.map(x => x.part)).toEqual(['hit', 'chime', 'sparkle']);
    for (const layer of [...LEVEL_UP_LAYERS, ...MILESTONE_LEVEL_UP_LAYERS]) {
      expect(layer.from).toBeGreaterThan(0); expect(layer.to).toBeGreaterThan(0);
      expect(layer.dur).toBeGreaterThan(0); expect(layer.dur).toBeLessThan(1);
    }
  });
  it('silently skips muted/invalid volumes and safely handles missing WebAudio', () => {
    expect(playLevelUpCinematic(0)).toBe(false); expect(playLevelUpCinematic(Number.NaN)).toBe(false);
    expect(() => playLevelUpCinematic(0.8, true)).not.toThrow();
  });
});
describe('level-up synthesis', () => {
  it('has charge, impact, chime and sparkle layers, with a larger milestone variation', () => {
    expect(LEVEL_UP_LAYERS.map(x => x.part)).toEqual(['charge', 'hit', 'chime', 'sparkle']);
    expect(MILESTONE_LEVEL_UP_LAYERS.map(x => x.part)).toEqual(['hit', 'chime', 'sparkle']);
    for (const layer of [...LEVEL_UP_LAYERS, ...MILESTONE_LEVEL_UP_LAYERS]) {
      expect(layer.from).toBeGreaterThan(0); expect(layer.to).toBeGreaterThan(0);
      expect(layer.dur).toBeGreaterThan(0); expect(layer.dur).toBeLessThan(1);
    }
  });
  it('silently skips muted/invalid volumes and safely handles missing WebAudio', () => {
    expect(playLevelUpCinematic(0)).toBe(false); expect(playLevelUpCinematic(Number.NaN)).toBe(false);
    expect(() => playLevelUpCinematic(0.8, true)).not.toThrow();
  });
});
