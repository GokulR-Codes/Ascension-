const launch = require('./launch');
const BASE_URL = process.env.URL || 'http://localhost:3000';
const OUT = require('path').join(__dirname, '../../docs/screenshots');
let pass = 0, fail = 0;
const check = (n, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  -> ' + extra : ''}`); };
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
  const errors = [], bad = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(`${m.text()} @ ${m.location().url}`); }); page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); }); page.on('requestfailed', r => { const reason=r.failure()?.errorText||''; if(!/ERR_ABORTED/.test(reason)) bad.push(`failed ${r.url()} ${reason}`); });
  await page.goto(`${BASE_URL}/settings`); await page.getByLabel('Color theme').waitFor();
  await page.getByLabel('Color theme').selectOption('neon');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'neon');
  const neon = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg-0').trim());
  check('T1 Neon Cyber applies its own CSS-variable palette', neon.toLowerCase() === '#030712', neon);
  await page.reload(); await page.getByLabel('Color theme').waitFor();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'neon');
  check('T2 theme preference persists across reload', await page.getByLabel('Color theme').inputValue() === 'neon');
  await page.getByLabel('Color theme').selectOption('sakura');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'sakura');
  check('T3 Sakura Dawn applies its own CSS-variable palette', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg-0').trim()) === '#100b13');
  await page.screenshot({ path: `${OUT}/phase8-theme-desktop.png`, fullPage: true });

  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click();
  const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' }); await dialog.waitFor();
  check('K1 help opens as an accessible modal and makes the app root inert', await page.locator('#app-root').evaluate(el => el.hasAttribute('inert')));
  await page.keyboard.press('Shift+Tab');
  check('K2 focus is trapped at the dialog boundary', await dialog.getByRole('button', { name: 'Close keyboard shortcuts' }).evaluate(el => el === document.activeElement));
  await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'detached' }); await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Keyboard shortcuts');
  const rootActive = !(await page.locator('#app-root').evaluate(el => el.hasAttribute('inert'))); const focusBack = await page.getByRole('button', { name: 'Keyboard shortcuts' }).evaluate(el => el === document.activeElement); check('K3 Escape closes help, restores app interactivity and returns focus', rootActive && focusBack, JSON.stringify({ rootActive, focusBack, active: await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className}`) }));

  await page.keyboard.press('q'); await page.waitForURL('**/quests');
  check('K4 Q navigates to the existing Missions route', new URL(page.url()).pathname === '/quests');
  await page.goto(`${BASE_URL}/settings`); await page.getByLabel('Color theme').waitFor();
  const mute = page.locator('label').filter({ hasText: 'Mute effects and music' }).locator('input[type=checkbox]');
  const before = await mute.isChecked(); await page.locator('body').click({ position: { x: 5, y: 5 } }); await page.keyboard.press('m');
  await page.waitForFunction(expected => {
    const label = [...document.querySelectorAll('label')].find(x => x.textContent.includes('Mute effects and music'));
    return label?.querySelector('input')?.checked !== expected;
  }, before);
  check('K5 M toggles only the effects/music mute setting', await mute.isChecked() !== before);
  check('K6 Settings keeps the mandatory voice-on policy visible', await page.locator('[data-testid="voice-always-on"]').isVisible());

  await page.goto(`${BASE_URL}/`); await page.locator('body').focus(); await page.keyboard.press('Space');
  await page.waitForURL('**/study#start');
  check('K7 Space with no active timer opens Study without auto-starting a session', new URL(page.url()).pathname === '/study' && await page.locator('[role="dialog"]').count() === 0);

  await page.getByRole('button', { name: 'Start session' }).click();
  await page.getByRole('button', { name: 'Pause' }).waitFor();
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Resume' }).waitFor();
  check('K8 Space pauses an active session without ending it', await page.getByRole('button', { name: 'Resume' }).isVisible());
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Pause' }).waitFor();
  check('K9 Space resumes the same active session', await page.getByRole('button', { name: 'Pause' }).isVisible());

  await page.setViewportSize({ width: 360, height: 800 }); await page.goto(`${BASE_URL}/settings`); await page.getByLabel('Color theme').waitFor();
  await page.screenshot({ path: `${OUT}/phase8-theme-mobile.png`, fullPage: true });
  check('R1 settings and new header affordance fit a 360 px viewport', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await page.evaluate(() => `${document.documentElement.scrollWidth}px/${innerWidth}px`));
  check('R2 no browser console/page errors or failed requests', errors.length === 0 && bad.length === 0, JSON.stringify({ errors, bad }));
  await ctx.close(); await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
