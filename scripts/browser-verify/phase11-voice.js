// Voice-over is MANDATORY. This verifies the real audio path in a real (headless) Chromium with NO instrumentation of the speech engine:
// when the browser has no usable Web Speech voice, the bundled fallback engine must synthesize and PLAY the line. We hook AudioBufferSourceNode.start
// to capture exactly what is sent to the speakers (duration, peak amplitude, gain), which is the closest a headless run gets to "hearing" it.
const launch = require('./launch'); const { check, done } = launch.makeChecker();
const URL = process.env.URL || 'http://localhost:3000';
const CAPTURE = () => {
  window.__played = []; window.__gains = [];
  const AC = window.AudioContext || window.webkitAudioContext;
  const cg = AC.prototype.createGain; AC.prototype.createGain = function () { const g = cg.call(this); window.__gains.push(g); return g; };
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    const b = this.buffer; let peak = 0; if (b) { const d = b.getChannelData(0); for (let i = 0; i < d.length; i += 4) peak = Math.max(peak, Math.abs(d[i])); }
    const g = window.__gains[window.__gains.length - 1]; window.__played.push({ seconds: b ? b.duration : 0, peak, gain: g ? g.gain.value : null }); return st.apply(this, a);
  };
};
const REMOVE_SYNTH = () => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); delete window.SpeechSynthesisUtterance; };
(async () => {
  const browser = await launch(); const errs = [];
  const open = async (init) => { const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } }); await ctx.addInitScript(CAPTURE); if (init) await ctx.addInitScript(init); const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); return { ctx, page }; };
  const until = async (page, fn, ms = 12000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn).catch(() => false)) return true; await page.waitForTimeout(150); } return false; };
  const test = async page => { await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.getByRole('button', { name: 'Test the voice' }).click(); };

  // 1. Browser has NO Web Speech API at all.
  { const { ctx, page } = await open(REMOVE_SYNTH); await test(page);
    const ok = await until(page, () => window.__played.length > 0); const pl = await page.evaluate(() => window.__played);
    check('V1 no Web Speech API: the bundled voice still plays the line through WebAudio', ok && pl[0].seconds > 2 && pl[0].peak > 0.1 && pl[0].peak < 0.98, JSON.stringify(pl[0]));
    check('V2 the user is told the built-in voice spoke, and no failure alert is shown', await until(page, () => /built-in voice spoke/.test(document.body.textContent)) && (await page.getByTestId('voice-fail').count()) === 0);
    check('V3 caption window is shown with the line', (await page.locator('[aria-label="Voice preview"] .cap').count()) === 1);
    await ctx.close(); }

  // 2. Web Speech exists but is silent: accepts the utterance, never starts (real-world "no voices installed").
  { const { ctx, page } = await open(() => { const s = { getVoices: () => [], speak() { /* accepted, never starts */ }, cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    const t0 = Date.now(); await test(page); const ok = await until(page, () => window.__played.length > 0, 15000); const dt = Date.now() - t0;
    check('V4 silent Web Speech engine: after its start timeout the bundled voice plays the line', ok, `${dt} ms`); check('V5 failover happened within ~4 s (zero reported voices => short start timeout)', ok && dt < 4000, `${dt} ms`);
    await ctx.close(); }

  // 2b. The REAL, un-instrumented speech engine of this Chromium (headless = no usable voice): whatever it does, the line must end up audible.
  { const { ctx, page } = await open(null); await test(page); const ok = await until(page, () => window.__played.length > 0, 20000); const pl = await page.evaluate(() => window.__played);
    const nat = await page.evaluate(() => (window.speechSynthesis ? window.speechSynthesis.getVoices().length : -1));
    check('V4b real browser engine (' + nat + ' voices reported): the line is still audible through the fallback', ok && pl[0].seconds > 2 && pl[0].peak > 0.1 && pl[0].peak < 0.98, JSON.stringify(pl[0])); await ctx.close(); }

  // 3. Web Speech works: the browser voice is used and the fallback is NOT loaded.
  { const { ctx, page } = await open(() => { window.__spoken = []; const s = { getVoices: () => [{ name: 'Fake Natural', lang: 'en-US', localService: true, default: true }], speak(u) { window.__spoken.push(u.text); setTimeout(() => { u.onstart && u.onstart({}); setTimeout(() => u.onend && u.onend({}), 30); }, 20); }, cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {} }; Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    const reqs = []; page.on('request', r => reqs.push(r.url())); await test(page); await until(page, () => window.__spoken.length > 0, 5000); await page.waitForTimeout(500);
    check('V6 healthy browser voice is used (fallback engine never downloaded, nothing played through WebAudio)', (await page.evaluate(() => window.__spoken.length)) === 1 && !reqs.some(u => /\/voice\/mespeak/.test(u)) && (await page.evaluate(() => window.__played.length)) === 0);
    await ctx.close(); }

  // 4. Mute + master 0: voice-over is still audible, at no less than the 35% floor.
  { const { ctx, page } = await open(REMOVE_SYNTH); await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
    await page.getByLabel(/Mute effects and music/).check({ force: true }); await page.getByLabel('Master volume').fill('0'); await page.waitForTimeout(200);
    check('V7 there is no switch that turns the voice-over off', (await page.getByLabel(/Spoken lines/).count()) === 0 && (await page.getByTestId('voice-always-on').count()) === 1);
    await page.getByRole('button', { name: 'Test the voice' }).click(); const ok = await until(page, () => window.__played.length > 0); const pl = await page.evaluate(() => window.__played);
    check('V8 muted + master 0%: voice still plays at the 35% floor', ok && Math.abs(pl[0].gain - 0.35) < 0.02, JSON.stringify(pl[0]));
    await ctx.close(); }

  check('V9 no console errors/warnings or page errors in any scenario (including fallback loading)', errs.length === 0, errs.join(' | '));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
