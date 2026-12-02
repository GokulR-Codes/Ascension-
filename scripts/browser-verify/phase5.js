// Phase 5: visuals, responsive nav, level-up dialog accessibility, rank frame, reduced motion. Fresh browser profile, real UI.
// Run alone against a running production server:  node scripts/browser-verify/phase5.js   (OUT = screenshot folder)
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
const ROUTES = ['/', '/study', '/quests', '/activity', '/progress', '/achievements', '/inbox', '/progress/analytics', '/settings'];
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => {
    window.__levelupSpoken = [];
    const s = { getVoices: () => [{ name: 'Level-up test voice', lang: 'en-US', localService: true, default: true }], speak(u) { window.__levelupSpoken.push(u.text); setTimeout(() => u.onstart?.({}), 10); setTimeout(() => u.onend?.({}), 80); }, cancel() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = 'en-US'; this.rate = 1; this.volume = 1; };
  });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const dialog = page.getByRole('dialog', { name: 'Level up' });
  const addQuest = async (title, diff) => { await page.goto(URL + '/quests'); await page.getByLabel('Mission title').first().fill(title); await page.getByLabel('Difficulty').first().selectOption(diff); await page.getByRole('button', { name: 'Add mission' }).click(); };
  const inDialog = () => page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('[role=dialog]'));
  const clockSeconds = text => text.trim().split(':').map(Number).reduce((total, part) => total * 60 + part, 0);

  // ---- character frame + desktop nav
  await page.goto(URL); await page.waitForSelector('.lvl'); await page.waitForTimeout(900); await page.evaluate(() => { window.__levelupSpoken = []; });
  check('V1 hero keeps its selector contract (.lvl "Lv 1", one .muted in .hero)', (await page.locator('.lvl').innerText()) === 'Lv 1' && (await page.locator('.hero .muted').count()) === 1);
  check('V2 portrait frame is rank E coloured', (await page.locator('.avatar.framed').getAttribute('data-rank')) === 'E' && (await page.locator('.hero').evaluate(e => getComputedStyle(e).getPropertyValue('--rk').trim().toLowerCase())) === '#8fa3bf');
  check('V3 exactly one navigation landmark with 8 links, one marked current', (await page.getByRole('navigation').count()) === 1 && (await page.getByRole('navigation').getByRole('link').count()) === 8 && (await page.locator('nav [aria-current=page]').count()) === 1);
  check('V4 desktop nav is a top bar with full labels', await page.evaluate(() => { const n = document.querySelector('nav'); const r = n.getBoundingClientRect(); return r.top < 5 && getComputedStyle(n).position === 'sticky' && n.querySelector('.lbl-full').offsetParent !== null && n.querySelector('.lbl-short').offsetParent === null; }));
  check('V5 link names are single labels (Achievements)', (await page.getByRole('navigation').getByRole('link', { name: 'Achievements' }).count()) === 1);
  await page.screenshot({ path: OUT + '/p5-desktop-dashboard.png' });

  // ---- level-up dialog: keyboard + focus contract
  await page.getByRole('navigation').getByRole('link', { name: 'Study' }).click(); await page.waitForURL('**/study');
  await page.getByRole('button', { name: 'Start session' }).click(); await page.locator('[role="timer"]').waitFor({ state: 'visible' }); await page.waitForTimeout(1200);
  const timerBeforeCinematic = clockSeconds(await page.locator('[role="timer"]').innerText()); const timerBaselineMs = Date.now();
  await page.getByRole('navigation').getByRole('link', { name: 'Missions' }).click(); await page.waitForURL('**/quests');
  await page.getByLabel('Mission title').first().fill('Slay the dragon'); await page.getByLabel('Difficulty').first().selectOption('LEGENDARY'); await page.getByRole('button', { name: 'Add mission' }).click();
  const complete = page.getByRole('button', { name: 'Complete', exact: true }); await complete.focus(); await complete.press('Enter');
  await dialog.waitFor({ state: 'visible' }); await page.waitForTimeout(1300);
  check('V6 level-up dialog has name "Level up" and a Continue button', await dialog.isVisible() && await page.getByRole('button', { name: 'Continue' }).isVisible());
  check('V7 focus moves into the dialog (Continue)', (await page.evaluate(() => document.activeElement && document.activeElement.textContent)) === 'Continue');
  check('V8 dialog is modal and shows Lv 1 → Lv N text', (await dialog.getAttribute('aria-modal')) === 'true' && /Lv 1\s*→\s*Lv \d+/.test(await dialog.innerText()), await dialog.innerText());
  const spoken = await page.evaluate(() => window.__levelupSpoken);
  check('V8a personalized voice reaches the speaker and has a synchronized caption', spoken.some(x => x.includes('Regression Tester') && /level \d+/.test(x)) && await dialog.locator('.lu-caption .cap-text').count() === 1, JSON.stringify(spoken));
  const progress = await dialog.getByRole('progressbar', { name: 'Experience progress after level up' }).getAttribute('aria-valuenow'); const xpLabel = await dialog.locator('.lu-xp-label').innerText();
  check('V8b XP overflow reports current-level progress and earned XP', progress !== null && /\+\d+ XP/.test(xpLabel), `${progress}; ${xpLabel}`);
  await page.waitForFunction(() => /stronger now\./i.test(document.querySelector('.lu-caption .cap-text')?.innerText ?? ''), null, { timeout: 10000 });
  await page.screenshot({ path: OUT + '/p5-levelup.png' });
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250); await page.screenshot({ path: OUT + '/p5-mobile-levelup.png' });
  const continueBox = await page.getByRole('button', { name: 'Continue' }).boundingBox();
  check('V8d mobile level-up keeps Continue within the viewport', !!continueBox && continueBox.x >= 0 && continueBox.y >= 0 && continueBox.x + continueBox.width <= 390 && continueBox.y + continueBox.height <= 844, JSON.stringify(continueBox));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForSelector('.lu-skip', { timeout: 4000 });
  check('V8c Skip celebration appears after the delayed affordance window', await dialog.getByRole('button', { name: 'Skip celebration' }).isVisible());
  await page.waitForTimeout(1800);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab'); const trapped = await inDialog();
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); check('V9 Tab / Shift+Tab never leave the dialog', trapped && await inDialog());
  check('V10 the app behind the dialog is inert', await page.evaluate(() => document.getElementById('app-root').hasAttribute('inert')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  check('V11 Escape closes it and the page is interactive again', (await dialog.count()) === 0 && await page.evaluate(() => !document.getElementById('app-root').hasAttribute('inert')));
  check('V12 focus is restored to a real element (not lost on <body>)', await page.evaluate(() => document.activeElement && document.activeElement !== document.body), await page.evaluate(() => document.activeElement && (document.activeElement.tagName + ' ' + (document.activeElement.textContent || '').slice(0, 20))));
  const timerWallSeconds = Math.floor((Date.now() - timerBaselineMs) / 1000);
  await page.getByRole('navigation').getByRole('link', { name: 'Study' }).click(); await page.waitForURL('**/study'); await page.locator('[role="timer"]').waitFor({ state: 'visible' });
  const timerAfterCinematic = clockSeconds(await page.locator('[role="timer"]').innerText());
  check('V12a study timer continues through the level-up cinematic', timerAfterCinematic >= timerBeforeCinematic + Math.max(1, timerWallSeconds - 1), `${timerBeforeCinematic}s → ${timerAfterCinematic}s; ${timerWallSeconds}s wall time`);
  const lvlAfter = await page.evaluate(() => 0); void lvlAfter;

  // ---- Continue button also closes; rank-up recolours the frame
  let rankUpSeen = false;
  for (let i = 0; i < 7 && !rankUpSeen; i++) {
    await addQuest('Legend ' + i, 'LEGENDARY'); await page.getByRole('button', { name: 'Complete', exact: true }).first().click();
    let dialogOpened = false;
    try { await dialog.waitFor({ state: 'visible', timeout: 5000 }); dialogOpened = true; } catch { /* this completion did not cross a level */ }
    if (!dialogOpened) continue;
    if (/New rank:/i.test(await dialog.innerText())) {
      rankUpSeen = true;
      await page.waitForTimeout(1300);
      await page.screenshot({ path: OUT + '/p5-rankup.png' });
      check('V13 rank-up dialog names the new rank and uses the D colour', (await dialog.evaluate(e => getComputedStyle(e).getPropertyValue('--rk').trim().toLowerCase())) === '#49d99a');
      const levelFive = (await dialog.locator('.lu-to').innerText()).trim() === 'Lv 5';
      check('V13a level-5 rank-up uses the milestone cinematic treatment', levelFive && (await dialog.getAttribute('data-milestone')) === 'true' && (await dialog.locator('.lu-kicker').innerText()).includes('MILESTONE ASCENDED'), await dialog.locator('.lu-levels').innerText());
    }
    await page.getByRole('button', { name: 'Continue' }).click(); check('V14 Continue closes the dialog', (await dialog.count()) === 0);
  }
  if (!rankUpSeen) check('V13 rank-up reached', false);
  await page.goto(URL); await page.waitForSelector('.lvl'); await page.waitForTimeout(900);
  check('V15 dashboard frame is now rank D', (await page.locator('.avatar.framed').getAttribute('data-rank')) === 'D');
  check('V15b hunter visibly keeps its evolution title and layer after the cinematic closes', (await page.locator('.stage').getAttribute('data-evolution-stage')) !== null && (await page.locator('.stage-title').innerText()).includes('Focus Ranger') && await page.locator('.stage-title').isVisible() && (await page.locator('.stage-evolution').innerText()).includes('Evolution') && await page.locator('.stage-evolution').isVisible());
  await page.screenshot({ path: OUT + '/p5-desktop-rankD.png' });

  // ---- toasts animate in and out
  await addQuest('Quick', 'EASY'); await page.getByRole('button', { name: 'Complete', exact: true }).first().click(); await page.waitForSelector('.toast');
  await page.waitForFunction(() => document.querySelectorAll('.toast').length === 0, null, { timeout: 6000 }).then(() => check('V16 toasts leave the DOM after their exit', true), () => check('V16 toasts leave the DOM after their exit', false));

  // ---- reduced motion CSS switch
  const anim = () => page.evaluate(() => {
    let fixture = document.querySelector('[data-motion-test-fixture]');
    if (!fixture) { fixture = document.createElement('div'); fixture.className = 'fill sheen'; fixture.dataset.motionTestFixture = 'true'; fixture.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:100px;height:6px'; document.body.appendChild(fixture); }
    return getComputedStyle(fixture, '::after').animationName;
  });
  await page.goto(URL); await page.waitForSelector('.fill.sheen');
  check('V17 default (system, no OS preference): animations run', (await page.evaluate(() => document.documentElement.dataset.motion)) === 'auto' && (await anim()) === 'sheen');
  await page.evaluate(() => { document.documentElement.dataset.motion = 'reduce'; }); check('V18 data-motion=reduce stops CSS animation', (await anim()) === 'none');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => { document.documentElement.dataset.motion = 'auto'; }); check('V19 OS "reduce" + setting system stops animation', (await anim()) === 'none');
  await page.evaluate(() => { document.documentElement.dataset.motion = 'full'; }); check('V20 setting "off" overrides the OS preference', (await anim()) === 'sheen');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // ---- Motion (not only CSS) honours Settings.reducedMotion: sample the page-transition translateY on every frame after a client-side navigation
  const sampleNav = async linkName => {
    await page.evaluate(() => { window.__ys = []; const t0 = performance.now(); const tick = () => { const el = document.querySelector('.page'); if (el) { const m = getComputedStyle(el).transform; const y = m === 'none' ? 0 : parseFloat(m.split(',')[5]); window.__ys.push(Math.round(y * 10) / 10); } if (performance.now() - t0 < 1200) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.getByRole('navigation').getByRole('link', { name: linkName }).click(); await page.waitForTimeout(1300);
    const ys = await page.evaluate(() => window.__ys); const mid = new Set(ys.filter(y => y > 0.2 && y < 7.8)); return { n: ys.length, mid: mid.size };
  };
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.waitForTimeout(500);
  await page.getByLabel('Reduced motion').selectOption('on'); await page.waitForTimeout(300);
  const reduced = await sampleNav('Missions');
  check('V28 setting "Reduce motion": Motion skips the page-transition slide (no in-between frames)', reduced.n > 10 && reduced.mid === 0, JSON.stringify(reduced));
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click(); await page.waitForSelector('[aria-label="Preferences"]'); await page.waitForTimeout(600);
  await page.getByLabel('Reduced motion').selectOption('off'); await page.waitForTimeout(300);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const full = await sampleNav('Study');
  check('V29 setting "Always animate" overrides the OS reduce preference: the slide animates through in-between frames', full.mid >= 2, JSON.stringify(full));
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click(); await page.waitForSelector('[aria-label="Preferences"]'); await page.waitForTimeout(600);
  await page.getByLabel('Reduced motion').selectOption('system'); await page.waitForTimeout(300);
  const sys = await sampleNav('Missions');
  check('V30 setting "Follow device" + OS reduce: Motion reduces (no in-between frames)', sys.n > 10 && sys.mid === 0, JSON.stringify(sys));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => document.querySelector('[data-motion-test-fixture]')?.remove());

  // ---- mobile
  await page.setViewportSize({ width: 390, height: 800 }); await page.goto(URL); await page.waitForSelector('.lvl'); await page.waitForTimeout(900);
  const nav = await page.evaluate(() => { const n = document.querySelector('nav'); const r = n.getBoundingClientRect(); const links = [...n.querySelectorAll('a')]; return { pos: getComputedStyle(n).position, bottom: Math.round(innerHeight - r.bottom), minH: Math.min(...links.map(a => a.getBoundingClientRect().height)), minW: Math.min(...links.map(a => a.getBoundingClientRect().width)), short: n.querySelector('.lbl-short').offsetParent !== null, full: n.querySelector('.lbl-full').getBoundingClientRect().width > 2, all: links.every(a => a.getBoundingClientRect().right <= innerWidth + 1) }; });
  check('V21 mobile nav is a fixed bottom bar with short labels, all 8 on screen', nav.pos === 'fixed' && nav.bottom === 0 && nav.short && !nav.full && nav.all, JSON.stringify(nav));
  check('V21b mobile links keep their full accessible names', (await page.getByRole('navigation').getByRole('link', { name: 'Achievements' }).count()) === 1 && (await page.getByRole('navigation').getByRole('link', { name: 'Dashboard' }).count()) === 1);
  check('V22 mobile nav tap targets are at least 44px tall', nav.minH >= 44, String(nav.minH));
  check('V23 last content is not hidden behind the bar', await page.evaluate(() => { const m = document.querySelector('main'); return parseFloat(getComputedStyle(m).paddingBottom) >= document.querySelector('nav').getBoundingClientRect().height; }));
  for (const r of ROUTES) { await page.goto(URL + r); await page.waitForTimeout(450); const w = await page.evaluate(() => document.documentElement.scrollWidth); check(`V24 no horizontal overflow at 390px (${r === '/' ? 'dashboard' : r})`, w <= 391, String(w)); }
  await page.goto(URL); await page.waitForSelector('.lvl'); await page.waitForTimeout(900); await page.screenshot({ path: OUT + '/p5-mobile-dashboard.png' });
  await page.getByRole('navigation').getByRole('link', { name: 'Missions' }).click(); await page.waitForURL('**/quests');
  check('V25 mobile bottom bar navigates', page.url().endsWith('/quests') && (await page.locator('nav [aria-current=page]').innerText()).includes('Missions'));
  await addQuest('Mobile quest', 'EASY'); await page.getByRole('button', { name: 'Complete', exact: true }).first().click(); await page.waitForSelector('.toast');
  check('V26 toast sits above the bottom bar on mobile', await page.evaluate(() => { const t = document.querySelector('.toast').getBoundingClientRect(), n = document.querySelector('nav').getBoundingClientRect(); return t.bottom <= n.top + 1; }));

  check('V27 no console or page errors in the whole run', errors.length === 0, errors.slice(0, 3).join(' || '));
  await browser.close(); done();
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
