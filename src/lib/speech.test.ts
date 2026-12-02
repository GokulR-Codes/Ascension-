import { describe, it, expect } from 'vitest';
import { SpeechEnv, VoiceInfo, createSpeaker, estimateSpeechMs, pickVoice, scoreVoice, splitForSpeech, voiceChoices } from './speech';

const V = (name: string, lang: string, o: Partial<VoiceInfo> = {}): VoiceInfo => ({ name, lang, localService: true, default: false, ...o });
describe('voice selection', () => {
  const voices = [V('eSpeak English', 'en-US'), V('Google UK English Female', 'en-GB', { localService: false }), V('Microsoft Aria Online (Natural)', 'en-US', { localService: false }), V('Amelie', 'fr-FR'), V('Alex', 'en-US', { default: true })];
  it('prefers natural voices in the exact language and avoids robotic ones', () => { expect(pickVoice(voices, { lang: 'en-US' })?.name).toBe('Microsoft Aria Online (Natural)'); });
  it('falls back to the language family, then to captions only', () => { expect(pickVoice(voices, { lang: 'en-AU' })?.lang.startsWith('en')).toBe(true); expect(pickVoice([V('Amelie', 'fr-FR')], { lang: 'en-US' })).toBeNull(); expect(pickVoice([], {})).toBeNull(); });
  it('honours the saved voice when installed, otherwise ignores it', () => { expect(pickVoice(voices, { name: 'Alex', lang: 'en-US' })?.name).toBe('Alex'); expect(pickVoice(voices, { name: 'Gone', lang: 'en-US' })?.name).toBe('Microsoft Aria Online (Natural)'); });
  it('scores other languages unusable; picker lists best first and never returns empty when voices exist', () => {
    expect(scoreVoice(V('Amelie', 'fr-FR'), 'en-US')).toBe(-1); expect(voiceChoices(voices, 'en-US')[0].name).toBe('Microsoft Aria Online (Natural)'); expect(voiceChoices([V('Amelie', 'fr-FR')], 'en-US')).toHaveLength(1); expect(voiceChoices([])).toEqual([]);
    expect(scoreVoice(V('X', 'en_US'), 'en-US')).toBeGreaterThanOrEqual(40);
  });
});
describe('splitForSpeech / estimateSpeechMs', () => {
  it('keeps sentences whole when they fit and cuts long text on sentence then word boundaries', () => {
    expect(splitForSpeech('Hello there. How are you?')).toEqual(['Hello there. How are you?']); expect(splitForSpeech('   ')).toEqual([]);
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' '); const parts = splitForSpeech(long, 50); expect(parts.length).toBeGreaterThan(5); for (const p of parts) expect(p.length).toBeLessThanOrEqual(50); expect(parts.join(' ')).toBe(long);
    const sents = splitForSpeech('One is here. Two is here. Three is here.', 20); expect(sents).toEqual(['One is here.', 'Two is here.', 'Three is here.']);
  });
  it('estimates scale with length and rate, with a floor and safe rate', () => { expect(estimateSpeechMs('Hi')).toBe(900); expect(estimateSpeechMs('x'.repeat(140))).toBeGreaterThan(estimateSpeechMs('x'.repeat(70))); expect(estimateSpeechMs('x'.repeat(140), 1.3)).toBeLessThan(estimateSpeechMs('x'.repeat(140), 0.7)); expect(Number.isFinite(estimateSpeechMs('abc', NaN))).toBe(true); });
});
/** Fake browser: records spoken chunks; `gesture` flips on `fireGesture`. */
function fakeEnv(o: { available?: boolean; gesture?: boolean; voices?: VoiceInfo[]; result?: boolean; fallback?: boolean | 'fails' } = {}) {
  const fbSpoken: { text: string; rate: number; volume: number }[] = []; let fbCancels = 0;
  const spoken: { text: string; voice: string | null; lang: string; rate: number; volume: number }[] = []; let cbs: (() => void)[] = []; let gesture = o.gesture ?? true; let cancels = 0;
  let release: (() => void) | null = null; let hold = false;
  const env: SpeechEnv = {
    available: () => o.available ?? true, voices: () => o.voices ?? [V('Alex', 'en-US')], hasGesture: () => gesture, cancel: () => { cancels++; release?.(); },
    onGesture: cb => { cbs.push(cb); return () => { cbs = cbs.filter(x => x !== cb); }; },
    fallback: o.fallback ? { speak: (text, x) => { fbSpoken.push({ text, rate: x.rate, volume: x.volume }); return Promise.resolve(o.fallback !== 'fails'); }, cancel: () => { fbCancels++; } } : undefined,
    speakChunk: (text, x) => { spoken.push({ text, voice: x.voice?.name ?? null, lang: x.lang, rate: x.rate, volume: x.volume }); if (hold) { hold = false; return new Promise<boolean>(r => { release = () => r(true); }); } return Promise.resolve(o.result ?? true); },
  };
  return { env, spoken, fbSpoken, fbCancels: () => fbCancels, cancels: () => cancels, fireGesture: () => { gesture = true; const c = cbs; cbs = []; c.forEach(f => f()); }, holdNext: () => { hold = true; } };
}
describe('createSpeaker', () => {
  it('speaks with the picked voice, rate and volume and reports "spoken"', async () => {
    const f = fakeEnv(); const h = createSpeaker(f.env).speak('Hello there.', { rate: 1.1, volume: 0.5, lang: 'en-US' }); expect(await h.done).toBe('spoken');
    expect(f.spoken).toEqual([{ text: 'Hello there.', voice: 'Alex', lang: 'en-US', rate: 1.1, volume: 0.5 }]); expect(h.estMs).toBeGreaterThan(0);
  });
  it('falls back to captions-only: no speech API, zero volume, empty text, engine error', async () => {
    expect(await createSpeaker(fakeEnv({ available: false }).env).speak('Hi').done).toBe('captions-only');
    const f = fakeEnv(); expect(await createSpeaker(f.env).speak('Hi', { volume: 0 }).done).toBe('captions-only'); expect(await createSpeaker(f.env).speak('  ').done).toBe('captions-only'); expect(f.spoken).toEqual([]);
    expect(await createSpeaker(fakeEnv({ result: false }).env).speak('Hi').done).toBe('captions-only');
  });
  it('still speaks (engine default voice) when no voices are installed', async () => { const f = fakeEnv({ voices: [] }); expect(await createSpeaker(f.env).speak('Hi').done).toBe('spoken'); expect(f.spoken[0].voice).toBeNull(); });
  it('waits for the first gesture, then speaks once; cancel while waiting resolves "cancelled" and never speaks', async () => {
    const f = fakeEnv({ gesture: false }); const sp = createSpeaker(f.env); const h = sp.speak('Wait for me.'); expect(sp.pending()).toBe(true); expect(f.spoken).toEqual([]);
    f.fireGesture(); expect(await h.done).toBe('spoken'); expect(f.spoken).toHaveLength(1); expect(sp.pending()).toBe(false);
    const g = fakeEnv({ gesture: false }); const sp2 = createSpeaker(g.env); const h2 = sp2.speak('Never spoken.'); h2.cancel(); expect(await h2.done).toBe('cancelled'); g.fireGesture(); expect(g.spoken).toEqual([]);
  });
  it('a newer line replaces a pending one: only the latest is spoken on the gesture', async () => {
    const f = fakeEnv({ gesture: false }); const sp = createSpeaker(f.env); const a = sp.speak('First.'); const b = sp.speak('Second.'); expect(await a.done).toBe('cancelled'); f.fireGesture(); expect(await b.done).toBe('spoken'); expect(f.spoken.map(x => x.text)).toEqual(['Second.']);
  });
  it('speaking while speaking cancels the earlier line', async () => {
    const f = fakeEnv(); f.holdNext(); const sp = createSpeaker(f.env); const a = sp.speak('Long line one.'); await Promise.resolve(); const b = sp.speak('Line two.'); expect(await a.done).toBe('cancelled'); expect(await b.done).toBe('spoken'); expect(f.cancels()).toBeGreaterThanOrEqual(2);
  });
  it('splits long text into sequential chunks', async () => { const f = fakeEnv(); const text = Array.from({ length: 30 }, (_, i) => `This is sentence number ${i}.`).join(' '); expect(await createSpeaker(f.env).speak(text).done).toBe('spoken'); expect(f.spoken.length).toBeGreaterThan(3); });
});
describe('mandatory voice-over: guaranteed fallback engine', () => {
  const LONG = Array.from({ length: 12 }, (_, i) => `This is sentence number ${i}.`).join(' ');
  it('browser voice works: it speaks, the fallback is never used', async () => {
    const f = fakeEnv({ fallback: true }); const sp = createSpeaker(f.env); expect(await sp.speak('Hello.').done).toBe('spoken'); expect(f.fbSpoken).toEqual([]); expect(sp.engine()).toBe('web');
  });
  it('no Web Speech API at all: the fallback voices the whole line (never captions-only)', async () => {
    const f = fakeEnv({ available: false, fallback: true }); const sp = createSpeaker(f.env); const h = sp.speak(LONG, { rate: 1.1, volume: 0.6 });
    expect(await h.done).toBe('fallback'); expect(f.spoken).toEqual([]); expect(f.fbSpoken.length).toBeGreaterThan(1); expect(f.fbSpoken.map(x => x.text).join(' ')).toBe(LONG); expect(f.fbSpoken[0]).toMatchObject({ rate: 1.1, volume: 0.6 }); expect(sp.engine()).toBe('fallback');
  });
  it('browser voice fails (error, never starts, blocked): the fallback takes over and the line is still voiced', async () => {
    const f = fakeEnv({ result: false, fallback: true }); const sp = createSpeaker(f.env); expect(await sp.speak('Hi there.').done).toBe('fallback'); expect(f.fbSpoken.map(x => x.text)).toEqual(['Hi there.']);
  });
  it('after repeated browser-voice failures it goes straight to the fallback; retry() gives the browser voice another chance', async () => {
    const f = fakeEnv({ result: false, fallback: true }); const sp = createSpeaker(f.env);
    await sp.speak('One.').done; await sp.speak('Two.').done; const tried = f.spoken.length; expect(tried).toBe(2);
    await sp.speak('Three.').done; expect(f.spoken.length).toBe(tried); expect(f.fbSpoken.map(x => x.text)).toEqual(['One.', 'Two.', 'Three.']);
    const r = sp.retry(); expect(r).not.toBeNull(); await r!.done; expect(f.spoken.length).toBe(tried + 1);
  });
  it('only when BOTH engines fail is it "captions-only" (a defect the UI must surface), and subscribers are told', async () => {
    const f = fakeEnv({ result: false, fallback: 'fails' }); const sp = createSpeaker(f.env); let n = 0; sp.subscribe(() => n++);
    expect(await sp.speak('Hi.').done).toBe('captions-only'); expect(sp.engine()).toBe('none'); expect(sp.state()).toBe('idle'); expect(n).toBeGreaterThan(0);
    const g = fakeEnv({ available: false }); expect(await createSpeaker(g.env).speak('Hi.').done).toBe('captions-only');
  });
  it('state is observable: waiting for the first tap, then speaking, then idle; the fallback also waits for the tap', async () => {
    const f = fakeEnv({ gesture: false, available: false, fallback: true }); const sp = createSpeaker(f.env); const seen: string[] = []; sp.subscribe(() => seen.push(sp.state()));
    const h = sp.speak('Tap me.'); expect(sp.state()).toBe('waiting'); expect(f.fbSpoken).toEqual([]); f.fireGesture(); expect(await h.done).toBe('fallback'); expect(sp.state()).toBe('idle'); expect(seen).toEqual(['waiting', 'speaking', 'idle']);
  });
  it('cancelling stops the fallback too, and a cancelled line never reports a failure', async () => {
    const f = fakeEnv({ gesture: false, available: false, fallback: true }); const sp = createSpeaker(f.env); const h = sp.speak('Nope.'); h.cancel(); expect(await h.done).toBe('cancelled'); expect(f.fbCancels()).toBeGreaterThan(0); expect(sp.engine()).toBeNull();
  });
  it('retry() replays the last line with the same options; null before any line', async () => {
    const f = fakeEnv({ fallback: true }); const sp = createSpeaker(f.env); expect(sp.retry()).toBeNull(); await sp.speak('Again.', { rate: 1.2 }).done; await sp.retry()!.done; expect(f.spoken.map(x => x.text)).toEqual(['Again.', 'Again.']); expect(f.spoken[1].rate).toBe(1.2);
  });
});

