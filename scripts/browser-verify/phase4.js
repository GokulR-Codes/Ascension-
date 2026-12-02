// Phase 4: achievements, attributes, motivation nudges, separate XP / achievement toasts. Fresh browser profile, real UI.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  let levelUps = 0; await page.addLocatorHandler(page.getByRole('dialog', { name: 'Level up' }), async () => { levelUps++; await page.keyboard.press('Escape').catch(() => {}); if (await page.getByRole('dialog', { name: 'Level up' }).isVisible().catch(() => false)) await page.getByRole('button', { name: 'Continue' }).click(); });
  const total = async () => { await page.goto(URL); await page.waitForSelector('.lvl'); return Number((await page.locator('.hero .muted').innerText()).match(/(\d+) total XP/)[1]); };
  const attr = async id => { await page.goto(URL); await page.waitForSelector(`[data-attr=${id}]`); const t = await page.locator(`[data-attr=${id}]`).innerText(); return { level: Number(t.match(/Lv (\d+)/)[1]), pts: Number(t.match(/(\d+) pts/)[1]) }; };

  await page.goto(URL); await page.waitForSelector('.lvl');
  check('H1 brand-new account shows the single "begin" nudge', (await page.locator('[data-nudge]').count()) === 1 && await page.locator('[data-nudge=begin]').isVisible());
  check('H2 five attributes, all level 1 with 0 points', (await page.locator('[data-attr]').count()) === 5 && (await attr('intellect')).level === 1 && (await attr('vitality')).pts === 0);
  await page.goto(URL + '/achievements'); await page.waitForSelector('[aria-label="Achievement gallery"]');
  const n = await page.locator('[data-ach]').count();
  check('H3 gallery lists the whole catalog, none unlocked', n >= 40 && (await page.locator('[data-ach][data-unlocked=yes]').count()) === 0 && /^0 \/ \d+/.test(await page.locator('[data-stat=unlocked]').innerText()), String(n));
  check('H4 hidden achievements do not reveal their name', (await page.getByText('Hidden achievement').count()) === 2 && (await page.getByText('Dawn Patrol').count()) === 0);
  check('H5 locked achievements show a progress bar', (await page.locator('[data-ach=quest-10] [role=progressbar]').count()) === 1);

  // finish a quest -> separate toasts: +15 XP and First Blood
  await page.goto(URL + '/quests'); await page.getByLabel('Mission title').first().fill('Read chapter 1'); await page.getByLabel('Difficulty').first().selectOption('EASY'); await page.getByRole('button', { name: 'Add mission' }).click();
  await page.getByRole('button', { name: 'Complete', exact: true }).click(); await page.waitForSelector('.toast:has-text("Achievement")');
  const toasts = await page.locator('.toast').allInnerTexts();
  check('H6 the XP toast reports only the quest (+15 XP), not the bonus', toasts.some(t => t.includes('+15 XP')) && !toasts.some(t => t.includes('+40 XP')), toasts.join(' | '));
  check('H7 a separate toast announces First Blood', toasts.some(t => t.includes('Achievement unlocked') && t.includes('First Blood')));
  check('H8 total XP = 15 quest + 25 bonus', (await total()) === 40);
  const d1 = await attr('discipline'); check('H9 discipline reflects quest XP only (15 pts, not the bonus)', d1.pts === 15 && d1.level === 1, JSON.stringify(d1));
  await page.goto(URL + '/achievements'); await page.waitForSelector('[data-ach]');
  check('H10 gallery shows First Blood unlocked with its date and +25 XP', (await page.locator('[data-ach=quest-1]').innerText()).includes('Unlocked') && (await page.locator('[data-ach=quest-1]').innerText()).includes('+25 XP'));
  check('H11 summary counts 1 unlocked and 25 bonus XP', /^1 \//.test(await page.locator('[data-stat=unlocked]').innerText()) && (await page.locator('[aria-label="Achievement summary"]').innerText()).includes('25'));
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Unlocked' }).click();
  check('H12 "Unlocked" filter shows only unlocked', (await page.locator('[data-ach]').count()) === 1);
  await page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'All' }).click(); await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Consistency' }).click();
  check('H13 category filter narrows the list', (await page.locator('[data-ach]').count()) >= 5 && (await page.locator('[data-ach=quest-1]').count()) === 0);

  // reload + delete quest: still unlocked, no double pay
  await page.reload(); await page.waitForSelector('[data-ach]'); await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Quests' }).click();
  check('H14 achievement survives a reload', (await page.locator('[data-ach=quest-1][data-unlocked=yes]').count()) === 1);
  await page.goto(URL + '/quests'); await page.getByRole('group', { name: 'Filter missions' }).getByRole('button', { name: 'Completed' }).click();
  await page.getByRole('button', { name: /^Delete Read chapter 1/ }).click(); await page.getByRole('button', { name: /Confirm delete/ }).click();
  check('H15 deleting the quest does not remove the achievement or its XP', (await total()) === 40);
  await page.goto(URL + '/achievements'); await page.waitForSelector('[data-ach]'); check('H15b ...and it is still unlocked', (await page.locator('[data-ach=quest-1][data-unlocked=yes]').count()) === 1);

  // activities drive attributes + achievements
  await page.goto(URL + '/activity'); await page.waitForSelector('[aria-label="Log activity"]');
  await page.getByLabel('Activity type').selectOption('exercise'); await page.getByLabel('Amount').fill('60'); await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForTimeout(300);
  const v = await attr('vitality'); check('H16 exercise raises vitality (60 min = 30 XP = 30 pts)', v.pts === 30, JSON.stringify(v));
  await page.goto(URL + '/activity'); await page.getByLabel('Activity type').selectOption('problems'); await page.getByLabel('Amount').fill('100'); await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForTimeout(400);
  const f = await attr('focus'); check('H17 problems raise focus (100 x 4 XP, capped at 200/day)', f.pts === 200, JSON.stringify(f));
  await page.goto(URL + '/achievements'); await page.waitForSelector('[data-ach]');
  check('H18 Field Notes (first activity) and Problem Slayer (100 problems) unlocked', (await page.locator('[data-ach=log-1][data-unlocked=yes]').count()) === 1 && (await page.locator('[data-ach=problems-100][data-unlocked=yes]').count()) === 1);
  const xpNow = await total(); await page.reload(); await page.waitForSelector('.lvl'); await page.reload(); await page.waitForSelector('.lvl');
  check('H19 reloading repeatedly never pays an achievement twice', (await total()) === xpNow, String(xpNow));
  check('H20 nudges now include today\'s study goal and no longer "begin"', (await page.locator('[data-nudge=goal]').count()) === 1 && (await page.locator('[data-nudge=begin]').count()) === 0);

  // layout
  await page.setViewportSize({ width: 390, height: 800 }); await page.goto(URL + '/achievements'); await page.waitForSelector('[data-ach]');
  check('H21 mobile: achievements page does not scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.goto(URL); await page.waitForSelector('[data-attr]'); check('H22 mobile: dashboard does not scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${OUT}/p4-dashboard-mobile.png`, fullPage: true });
  check('G no console/page errors', errors.length === 0, errors.join(' | ').slice(0, 300));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
