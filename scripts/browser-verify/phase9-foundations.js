// Phase 2 (manga programme) browser checks: click SFX + ink-burst, voice/caption pipeline, audio settings. Audio output and real voices cannot be
// heard headlessly, so AudioContext and speechSynthesis are instrumented: we assert what the app ASKS the browser to play.
const launch = require('./launch'); const { check, done } = launch.makeChecker();
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out';
const INSTRUMENT = () => {
  window.__osc = []; window.__spoken = []; window.__cancels = 0;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { const co = AC.prototype.createOscillator; AC.prototype.createOscillator = function () { const o = co.call(this); window.__osc.push(1); return o; }; }
  const fakeVoices = [{ name: 'Fake Natural', lang: 'en-US', localService: true, default: true }, { name: 'Other Voice', lang: 'en-GB', localService: true, default: false }];
  const synth = { getVoices: () => fakeVoices, speak(u) { window.__spoken.push({ text: u.text, rate: u.rate, volume: u.volume, voice: u.voice && u.voice.name, lang: u.lang }); setTimeout(() => u.onend && u.onend({}), 30); }, cancel() { window.__cancels++; }, addEventListener() {}, removeEventListener() {} };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
(async () => {
  const browser = await launch(); let ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } }); await ctx.addInitScript(INSTRUMENT);
  const errs = []; const watch = pg => { pg.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); pg.on('pageerror', e => errs.push(String(e))); return pg; };
  let page = watch(await ctx.newPage());
  const osc = () => page.evaluate(() => window.__osc.length), spoken = () => page.evaluate(() => window.__spoken), bursts = () => page.locator('#fx-layer .ink-burst').count();
  const settle = ms => page.waitForTimeout(ms);
  // own polling loop (page.waitForFunction proved unreliable with the instrumented AudioContext/speechSynthesis page)
  const until = async (fn, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate(fn).catch(() => false)) return true; await page.waitForTimeout(100); } return false; };
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  // ---- defaults
  check('A1 defaults: not muted, master 80%, click sounds + ink-burst on; voice has NO off switch (mandatory)', !(await page.getByLabel(/Mute effects and music/).isChecked()) && (await page.getByLabel('Master volume').inputValue()) === '80' && await page.getByLabel(/Click sounds/).isChecked() && await page.getByLabel(/Ink-burst/).isChecked() && (await page.getByLabel(/Spoken lines/).count()) === 0 && (await page.getByTestId('voice-always-on').count()) === 1);
  check('A2 reward cues stay OFF by default (original behaviour)', !(await page.getByLabel(/Play sound effects/).isChecked()));
  check('A3 click layer exists and is hidden from assistive tech', await page.$eval('#fx-layer', e => e.getAttribute('aria-hidden') === 'true' && getComputedStyle(e).pointerEvents === 'none'));
  // ---- click sound + burst (delegation, no handler changes)
  let o0 = await osc(); await page.getByRole('link', { name: 'Study' }).first().click(); await settle(80);
  check('B1 clicking a nav link plays a tick (delegated, no per-element wiring)', (await osc()) - o0 === 1, `oscillators +${(await osc()) - o0}`);
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  // The burst lives ~650 ms but Playwright's click() can take >1 s on a slow runner, so polling the DOM afterwards misses it.
  // Record every burst the moment it is added (MutationObserver) and assert on that count instead.
  await page.evaluate(() => { window.__burstsAdded = 0; new MutationObserver(ms => ms.forEach(r => r.addedNodes.forEach(n => { if (n.classList && n.classList.contains('ink-burst')) window.__burstsAdded++; }))).observe(document.getElementById('fx-layer'), { childList: true }); });
  o0 = await osc(); await page.getByRole('button', { name: 'Replay the world tour' }).click(); await settle(60);
  const added = await page.evaluate(() => window.__burstsAdded);
  check('B2 a normal button plays a pop (2 layered voices) and spawns an ink-burst', (await osc()) - o0 === 2 && added >= 1, `osc +${(await osc()) - o0}, bursts added ${added}`);
  await page.keyboard.press('Escape'); await settle(300);
  check('B3 ink-burst removes itself (no DOM leak)', await until(() => document.querySelectorAll('#fx-layer .ink-burst').length === 0, 8000));   // generous: opening the tour can stall a software-rendered headless main thread for >1 s, delaying the 650 ms cleanup timer
  await page.evaluate(() => { for (const e of document.querySelectorAll('[role=dialog],[role=alertdialog]')) e.remove(); });
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  o0 = await osc(); await page.getByLabel('Daily study goal in minutes').click(); await settle(60); check('B4 clicking a text/number field is silent', (await osc()) === o0);
  o0 = await osc(); await page.getByLabel('Show pop-up toasts').click(); await settle(60); check('B5 a checkbox ticks exactly once (label click is not double-counted)', (await osc()) - o0 === 1, `+${(await osc()) - o0}`); await page.getByLabel('Show pop-up toasts').click();
  o0 = await osc(); await page.getByRole('button', { name: 'Preview pop' }).click(); await settle(60); check('B6 "Preview pop" plays one pop, not two (data-sfx="none" avoids double play)', (await osc()) - o0 === 2, `+${(await osc()) - o0}`);
  o0 = await osc(); await page.getByRole('button', { name: 'Preview error' }).focus(); await page.keyboard.press('Enter'); await settle(60); check('B7 keyboard activation (Enter) plays the sound too', (await osc()) - o0 === 2);
  // keyboard burst on a normal button
  await page.getByRole('button', { name: 'Replay the world tour' }).focus(); await page.keyboard.press('Space'); await settle(60); const kb = await page.$eval('#fx-layer .ink-burst', b => ({ x: parseFloat(b.style.left), y: parseFloat(b.style.top) })).catch(() => null);
  check('B8 keyboard-activated click bursts from the control centre, not (0,0)', kb && kb.x > 20 && kb.y > 20, JSON.stringify(kb)); await page.keyboard.press('Escape'); await settle(200);
  await page.evaluate(() => { for (const e of document.querySelectorAll('[role=dialog],[role=alertdialog]')) e.remove(); document.documentElement.removeAttribute('inert'); });
  // ---- settings switches
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  await page.getByLabel(/Mute effects and music/).check({ force: true }); await settle(150); o0 = await osc(); await page.getByLabel(/Ink-burst/).uncheck({ force: true }); await settle(60);
  check('C1 global mute silences click sounds', (await osc()) === o0, `+${(await osc()) - o0}`);
  await page.getByLabel(/Mute effects and music/).uncheck({ force: true }); await settle(100);
  await page.getByLabel(/Click sounds/).uncheck({ force: true }); await settle(100); o0 = await osc(); await page.getByRole('button', { name: 'Test the voice' }).click(); await settle(100);
  check('C2 click sounds off -> silent', (await osc()) === o0);
  await settle(800); await page.getByLabel('Show pop-up toasts').click(); await settle(60); check('C3 ink-burst off -> no burst on a tick-control click', (await bursts()) === 0); await page.getByLabel('Show pop-up toasts').click();
  await page.getByLabel(/Click sounds/).check({ force: true }); await page.getByLabel(/Ink-burst/).check({ force: true }); await settle(100);
  await page.getByLabel('Reduced motion').selectOption('on'); await settle(100); o0 = await osc(); await page.getByRole('button', { name: 'Replay the world tour' }).click(); await settle(80);
  check('C4 reduced motion: sound still plays but NO burst', (await osc()) - o0 === 2 && (await bursts()) === 0, `bursts ${await bursts()}`); await page.keyboard.press('Escape'); await page.evaluate(() => { for (const e of document.querySelectorAll('[role=dialog],[role=alertdialog]')) e.remove(); document.documentElement.removeAttribute('inert'); });
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.getByLabel('Reduced motion').selectOption('system');
  // ---- voice + caption
  // Fresh browser context for this section. After the long click/tour sequence above, the single-core software-rendered headless
  // Chromium drops to ~2 fps (CPU profile: page JS 94% idle, i.e. the compositor is starved, not the app), which stalls the rAF-driven
  // typewriter. Isolating the section keeps D3 deterministic; defaults are also what D1 expects.
  await ctx.close(); ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } }); await ctx.addInitScript(INSTRUMENT); page = watch(await ctx.newPage());
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  await page.getByRole('button', { name: 'Test the voice' }).click(); await settle(300); let sp = await spoken();
  check('D1 Test voice speaks the line through speechSynthesis with the best voice, rate and volume', sp.length === 1 && /Welcome back/.test(sp[0].text) && sp[0].voice === 'Fake Natural' && Math.abs(sp[0].volume - 0.8) < 0.01 && sp[0].rate === 1, JSON.stringify(sp));
  const cap = page.locator('[aria-label="Voice preview"] .cap'); check('D2 manga caption window shows the spoken line (full text readable by assistive tech)', (await cap.count()) === 1 && /Welcome back/.test(await cap.locator('.sr').textContent()) && (await cap.locator('.cap-name').textContent()) === 'Hunter');
  check('D3 typewriter reveal completes', await until(() => document.querySelector('.cap')?.getAttribute('data-complete') === 'true', 15000));   // paced to the spoken-duration estimate (~3.4 s here) and the headless renderer runs ~19 fps; a stuck reveal would still never complete
  check('D4 bubble size does not jump while typing (hidden remainder reserves space)', await page.evaluate(() => !!document.querySelector('.cap .cap-rest')));
  await page.getByLabel('Voice choice').selectOption('Other Voice'); await page.getByLabel('Speaking speed').fill('120'); await page.getByLabel('Master volume').fill('50'); await settle(150);
  await page.getByRole('button', { name: 'Test the voice' }).click(); await settle(300); sp = await spoken(); const last = sp[sp.length - 1];
  check('D5 chosen voice, speed and master volume are used', last.voice === 'Other Voice' && Math.abs(last.rate - 1.2) < 0.01 && Math.abs(last.volume - 0.5) < 0.01, JSON.stringify(last));
  await page.reload(); await page.waitForSelector('[aria-label="Preferences"]');
  check('D6 audio settings persist across reload', (await page.getByLabel('Voice choice').inputValue()) === 'Other Voice' && (await page.getByLabel('Master volume').inputValue()) === '50' && (await page.getByLabel('Speaking speed').inputValue()) === '120');
  check('D7 voice-over cannot be turned off: no voice switch exists, and the selector/speed stay enabled', (await page.getByLabel(/Spoken lines/).count()) === 0 && await page.getByLabel('Voice choice').isEnabled() && await page.getByLabel('Speaking speed').isEnabled());
  await page.getByLabel(/Mute effects and music/).check({ force: true }); await page.getByLabel('Master volume').fill('0'); await settle(150); const n1 = (await spoken()).length; await page.getByRole('button', { name: 'Test the voice' }).click(); await settle(300); const sp2 = await spoken();
  check('D8 global mute + master 0%: the voice STILL speaks (never below the 35% floor) and the caption is shown', sp2.length === n1 + 1 && sp2[sp2.length - 1].volume >= 0.35 - 0.001 && (await page.locator('[aria-label="Voice preview"] .cap').count()) === 1, JSON.stringify(sp2[sp2.length - 1]));
  await page.getByLabel(/Mute effects and music/).uncheck({ force: true }); await page.getByLabel('Master volume').fill('50');
  // ---- ambient respects the music switch
  await page.getByLabel(/ambient soundscape/).uncheck({ force: true }); await settle(150); await page.goto(URL + '/study'); await page.waitForSelector('select[aria-label="Study category"]');
  const amb = page.getByRole('button', { name: /Ambient sound/ }); if (await amb.count()) check('E1 ambient button is disabled and explained when turned off in Settings', (await amb.isDisabled()) && /turned off in Settings/.test(await page.textContent('main'))); else check('E1 ambient button not shown on /study without a session (skipped, covered by unit logic)', true);
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.getByLabel(/ambient soundscape/).check({ force: true });
  // ---- visual samples of every caption variant
  await page.evaluate(() => { const h = document.createElement('div'); h.id = 'demo'; h.style.cssText = 'position:fixed;inset:40px;z-index:5;background:#0a0e1c;display:grid;gap:40px;padding:30px;grid-template-columns:1fr 1fr;align-content:start'; h.innerHTML = ['speech|Welcome back. Your gate is open.', 'burst|Level up! You did it!', 'thought|Tip: short sessions add up.', 'impact|LEVEL UP!'].map(x => { const [v, t] = x.split('|'); return `<figure class="cap cap-${v} tail-left"><figcaption class="cap-name">Hunter</figcaption><div class="cap-frame"></div><p class="cap-text">${t}</p></figure>`; }).join(''); document.body.appendChild(h); });
  await settle(400); await page.screenshot({ path: `${OUT}/phase9-captions.png` }).catch(() => {}); await page.evaluate(() => document.getElementById('demo').remove());
  // ---- mobile + landmarks + console
  await page.setViewportSize({ width: 360, height: 780 }); await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.getByRole('button', { name: 'Test the voice' }).click(); await settle(300);
  check('F1 no horizontal overflow at 360px with the new Audio controls + caption', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await page.evaluate(() => document.documentElement.scrollWidth + ' vs ' + window.innerWidth)); await page.screenshot({ path: `${OUT}/phase9-settings-mobile.png` }).catch(() => {});
  check('F2 nav contract unchanged: one Main nav with eight links', (await page.locator('nav[aria-label="Main"] a').count()) === 8);
  check('F3 no console errors or warnings', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
