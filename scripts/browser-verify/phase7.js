// Phase 7: Shadow System redesign. Tour, effects/character settings, focus ritual, quick actions, event bridge, reduced motion, mobile overflow.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.addLocatorHandler(page.getByRole('dialog', { name: 'Level up' }), async () => { await page.getByRole('button', { name: 'Continue' }).click(); });
  const shot = n => page.screenshot({ path: `${OUT}/p7-${n}.png` });
  const nav = async p => { await page.getByRole('navigation').getByRole('link', { name: p }).click(); await page.waitForTimeout(250); };
  await page.goto(URL); await page.waitForSelector('.lvl');
  // ---- world layer + html state
  check('R1 world layer present and decorative', (await page.locator('.world[aria-hidden="true"]').count()) === 1);
  check('R2 html carries rank + fx tier', (await page.evaluate(() => document.documentElement.dataset.rank)) === 'E' && ['full', 'balanced', 'minimal'].includes(await page.evaluate(() => document.documentElement.dataset.fx)));
  check('R3 hunter stage idle on a fresh account', (await page.locator('.stage').getAttribute('data-state')) === 'idle');
  // ---- quick actions
  await page.getByRole('button', { name: 'Quick actions' }).click();
  check('R4 quick actions list has 4 destinations', (await page.getByRole('list', { name: 'Quick actions' }).getByRole('link').count()) === 4);
  await page.getByRole('link', { name: /Add a mission/ }).click(); await page.waitForTimeout(500);
  check('R5 "Add a mission" lands on /quests with the title field focused', page.url().endsWith('/quests#new') && (await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label'))) === 'Mission title');
  await page.getByRole('button', { name: 'Quick actions' }).click(); await page.getByRole('link', { name: /Start a study session/ }).click(); await page.waitForTimeout(500);
  check('R6 "Start a study session" focuses the Start button', (await page.evaluate(() => document.activeElement && document.activeElement.textContent)) === 'Start session');
  await page.getByRole('button', { name: 'Quick actions' }).click(); await page.keyboard.press('Escape');
  check('R7 Escape closes the quick-actions menu', (await page.getByRole('list', { name: 'Quick actions' }).count()) === 0);
  // ---- tour
  await nav('Dashboard'); await page.waitForSelector('.invite');
  check('R8 first-run invitation shown', (await page.getByRole('complementary', { name: 'World tour invitation' }).count()) === 1);
  await page.getByRole('button', { name: 'Start the tour' }).click(); await page.waitForSelector('[role=dialog][aria-label="World tour"]'); await page.waitForTimeout(500);
  check('R9 tour is a modal dialog; app behind is inert; focus inside', (await page.evaluate(() => document.getElementById('app-root').hasAttribute('inert') && document.querySelector('[aria-label="World tour"]').contains(document.activeElement))));
  check('R10 four chapters present', (await page.locator('[data-chapter]').count()) === 4);
  await shot('tour-1');
  await page.getByRole('button', { name: /3\. Throne/ }).click(); await page.waitForTimeout(1200);
  check('R11 chapter nav jumps and marks the active chapter', (await page.locator('.tour-chapters [aria-current=step]').innerText()).includes('Throne'));
  await shot('tour-3');
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  check('R12 Tab stays inside the tour', await page.evaluate(() => document.querySelector('[aria-label="World tour"]').contains(document.activeElement)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  check('R13 Escape skips the tour and the app is interactive again', (await page.locator('[aria-label="World tour"]').count()) === 0 && !(await page.evaluate(() => document.getElementById('app-root').hasAttribute('inert'))));
  await page.reload(); await page.waitForSelector('.lvl');
  check('R14 skipping is remembered: no invitation after reload', (await page.locator('.invite').count()) === 0);
  await nav('Settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.getByRole('button', { name: 'Replay the world tour' }).click(); await page.waitForSelector('[aria-label="World tour"]');
  check('R15 tour can be replayed from Settings', true); await page.getByRole('button', { name: 'Skip tour' }).click(); await page.waitForTimeout(200);
  // ---- effects + character settings
  await page.getByLabel('Visual effects').selectOption('minimal'); await page.waitForTimeout(300);
  check('R16 effects=minimal: no particle canvas, html data-fx=minimal', (await page.locator('canvas.w-motes').count()) === 0 && (await page.evaluate(() => document.documentElement.dataset.fx)) === 'minimal');
  await page.getByLabel('Visual effects').selectOption('full'); await page.waitForTimeout(400);
  const canvases = await page.locator('canvas.w-motes').count(); check('R17 effects=full: particle canvas present (one)', canvases === 1);
  await page.getByLabel('Hunter display').selectOption('hidden'); await nav('Dashboard'); await page.waitForSelector('.lvl');
  check('R18 hunter hidden: no stage, identity + level still shown', (await page.locator('.hunter').count()) === 0 && (await page.locator('.lvl').innerText()) === 'Lv 1');
  await nav('Settings'); await page.getByLabel('Hunter display').selectOption('full'); await nav('Dashboard'); await page.waitForSelector('.hunter');
  check('R19 hunter back to full', (await page.locator('.hunter').count()) === 1);
  // ---- event bridge: complete a quest -> hunter reacts once, returns to idle, does not replay after reload
  await nav('Missions'); await page.getByLabel('Mission title').fill('Bridge test'); await page.getByRole('button', { name: 'Add mission' }).click();
  await page.getByRole('button', { name: 'Complete', exact: true }).first().click(); await nav('Dashboard'); await page.waitForSelector('.stage');
  const st1 = await page.locator('.stage').getAttribute('data-state'); check('R20 after completing a quest the hunter reacts (any reactive state, achievement first by priority) on the dashboard', ['achievement', 'quest', 'xp', 'level', 'rank'].includes(st1), st1);
  check('R21 readout names the real XP and source', /\+35 XP · Mission/.test(await page.locator('.readout').innerText()), await page.locator('.readout').innerText());
  await page.waitForTimeout(3800); check('R22 hunter returns to idle after the bounded sequence', (await page.locator('.stage').getAttribute('data-state')) === 'idle');
  await page.reload(); await page.waitForSelector('.stage'); check('R23 refresh never replays an old event', (await page.locator('.stage').getAttribute('data-state')) === 'idle');
  // ---- focus ritual
  await nav('Study'); await page.getByRole('button', { name: 'Start session' }).click(); await page.waitForSelector('[role=timer]');
  check('R24 running session shows the focus ring (25 ticks) around the real timer', (await page.locator('.ritual line.tick').count()) === 25 && (await page.getByRole('timer').count()) === 1);
  check('R25 hunter/world enter focus (html data-focus=on)', (await page.evaluate(() => document.documentElement.dataset.focus)) === 'on');
  await page.getByRole('button', { name: 'Focus mode' }).click(); await page.waitForTimeout(400);
  check('R26 focus mode hides navigation, keeps the timer', (await page.evaluate(() => getComputedStyle(document.querySelector('nav')).visibility)) === 'hidden' && (await page.getByRole('timer').isVisible()));
  await shot('focus-mode');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  check('R27 Escape leaves focus mode', (await page.evaluate(() => getComputedStyle(document.querySelector('nav')).visibility)) === 'visible');
  check('R28 ambient sound is OFF by default and needs a click', (await page.getByRole('button', { name: /Ambient sound off/ }).count()) === 1);
  await shot('study-running');
  await page.getByRole('button', { name: /End & claim XP/ }).click(); await page.waitForTimeout(400);
  // ---- achievements archive
  await nav('Achievements'); await page.waitForSelector('.agrid');
  check('R29 archive renders a sigil for every achievement', (await page.locator('.agrid .ach .sigil').count()) === (await page.locator('.agrid .ach').count()) && (await page.locator('.agrid .ach').count()) >= 20);
  await shot('achievements');
  // ---- reduced motion
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(URL); await page.waitForSelector('.lvl'); await page.waitForTimeout(400);
  check('R30 OS reduced motion: effects fall to minimal, no canvas', (await page.evaluate(() => document.documentElement.dataset.fx)) === 'minimal' && (await page.locator('canvas.w-motes').count()) === 0);
  check('R31 OS reduced motion: world/hunter CSS animations are off', (await page.evaluate(() => getComputedStyle(document.querySelector('.g-slow')).animationName)) === 'none' && (await page.evaluate(() => getComputedStyle(document.querySelector('.h-aura')).animationName)) === 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // ---- mobile: no horizontal overflow on any route, bottom nav usable
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const mp = await m.newPage();
  mp.on('pageerror', e => errors.push('MOBILE PAGEERROR ' + e.message));
  for (const r of ['/', '/study', '/quests', '/activity', '/progress', '/progress/analytics', '/achievements', '/inbox', '/settings']) {
    await mp.goto(URL + r); await mp.waitForTimeout(700);
    const o = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    check(`R32 mobile ${r}: no horizontal overflow`, o.sw <= o.cw + 1, JSON.stringify(o));
    if (r === '/') await mp.screenshot({ path: `${OUT}/p7-mobile-dash.png` });
  }
  const navBox = await mp.locator('nav.nav').boundingBox(); check('R33 mobile bottom nav sits at the bottom of the viewport', navBox && navBox.y + navBox.height >= 843);
  await mp.goto(URL); await mp.waitForSelector('.hero-actions'); const cta = await mp.locator('.hero-actions a').first().boundingBox();
  check('R34 mobile: primary action is above the fold', cta && cta.y + cta.height < 844, JSON.stringify(cta));
  check('R35 no console or page errors in the whole run', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); done();
})().catch(e => { console.log('SCRIPT ERROR', e.message); process.exit(1); });
