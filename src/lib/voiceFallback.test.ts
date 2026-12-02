import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { FALLBACK_AMPLITUDE, fallbackSpeed } from './voiceFallback';

// The shipped fallback assets (public/voice) must really synthesize audible speech: this is what guarantees the voice-over on devices without Web Speech.
describe('fallback voice engine (bundled eSpeak)', () => {
  it('ships its three assets plus the licence notice', () => { for (const f of ['mespeak.js', 'mespeak_config.json', 'en-us.json', 'NOTICE.txt']) expect(existsSync(`public/voice/${f}`), f).toBe(true); });
  it('the bundle registers no window "unload" listener (Chrome flags it: Permissions policy violation)', () => { expect(readFileSync('public/voice/mespeak.js', 'utf8')).not.toMatch(/unload/); });
  it('speed follows the rate multiplier and is clamped / safe', () => { expect(fallbackSpeed(1)).toBe(165); expect(fallbackSpeed(1.3)).toBeGreaterThan(fallbackSpeed(0.7)); expect(fallbackSpeed(99)).toBe(fallbackSpeed(1.3)); expect(fallbackSpeed(NaN)).toBe(165); });
  it('turns a real line into a valid, audible, multi-second WAV using the shipped config and voice files', () => {
    const me = createRequire(import.meta.url)('mespeak');
    me.loadConfig(JSON.parse(readFileSync('public/voice/mespeak_config.json', 'utf8'))); me.loadVoice(JSON.parse(readFileSync('public/voice/en-us.json', 'utf8')));
    const wav: ArrayBuffer = me.speak('Welcome back, Hunter. You have two hours left today.', { rawdata: true, voice: 'en/en-us', speed: 165, pitch: 52, amplitude: FALLBACK_AMPLITUDE, wordgap: 1 });
    const dv = new DataView(wav); expect(String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3))).toBe('RIFF');
    const rate = dv.getUint32(24, true); const samples = (wav.byteLength - 44) / 2; expect(samples / rate).toBeGreaterThan(2);
    let peak = 0; for (let i = 44; i + 1 < wav.byteLength; i += 2) peak = Math.max(peak, Math.abs(dv.getInt16(i, true))); expect(peak).toBeGreaterThan(3000); expect(peak).toBeLessThan(0.95 * 32768);   // headroom: no clipping once the browser resamples
  });
});
