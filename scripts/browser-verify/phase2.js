// Phase 2: quest board (edit/delete/deadline/priority/recurring), activity logging, XP integration, duplicate prevention.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
const dk = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  let levelUps = 0; await page.addLocatorHandler(page.getByRole('dialog', { name: 'Level up' }), async () => { levelUps++; await page.getByRole('button', { name: 'Continue' }).click(); });
  const xpText = async () => { await page.goto(URL); await page.waitForSelector('.lvl'); return page.locator('.hero .muted').innerText(); };
  const total = async () => Number((await xpText()).match(/(\d+) total XP/)[1]);
  const nav = async (p) => { await page.getByRole('navigation').getByRole('link', { name: p }).click(); await page.waitForTimeout(150); };
  const addQuest = async ({ title, diff, prio, deadline, repeat, interval, weekdays, notes }) => {
    await page.getByLabel('Mission title').first().fill(title);
    if (diff) await page.getByLabel('Difficulty').first().selectOption(diff); if (prio) await page.getByLabel('Priority').first().selectOption(prio);
    if (deadline) await page.getByLabel('Deadline').first().fill(deadline); if (repeat) await page.getByLabel('Repeat', { exact: true }).first().selectOption(repeat);
    if (interval) await page.getByLabel('Repeat interval').fill(String(interval));
    for (const w of weekdays || []) await page.getByRole('button', { name: w, exact: true }).click();
    if (notes) await page.getByLabel('Notes').first().fill(notes);
    await page.getByRole('button', { name: 'Add mission' }).click();
  };
  await page.goto(URL + '/quests'); await page.waitForSelector('[aria-label="New mission"]');
  check('P1 empty state', await page.getByText('No missions yet').isVisible());
  await page.getByRole('button', { name: 'Add mission' }).click(); check('P2 empty title rejected', await page.locator('[role=alert]').first().isVisible());

  // overdue + priority
  await addQuest({ title: 'Overdue thing', prio: 'HIGH', deadline: dk(-3), notes: 'finish before exam' });
  await addQuest({ title: 'Future thing', diff: 'HARD', deadline: dk(5) }); await addQuest({ title: 'No date quest', diff: 'EASY' });
  const groups = await page.locator('h3.grp').allInnerTexts();
  check('P3 groups: Overdue, Upcoming, No deadline', groups[0].startsWith('Overdue') && groups.some(g => g.startsWith('Upcoming')) && groups.some(g => g.startsWith('No deadline')), groups.join(' | '));
  const od = page.locator('[data-quest="Overdue thing"]');
  check('P4 overdue badge + priority + notes', (await od.innerText()).includes('Overdue by 3 days') && (await od.innerText()).includes('HIGH') && (await od.innerText()).includes('finish before exam'));
  check('P5 overdue listed before upcoming', (await page.locator('.quest .t').allInnerTexts())[0] === 'Overdue thing');
  check('P6 quest form cleared after add', (await page.getByLabel('Mission title').first().inputValue()) === '');
  await page.screenshot({ path: `${OUT}/p2-quests.png` });

  // complete one-off: +35 (NORMAL default? Overdue thing is NORMAL -> 35)
  await od.getByRole('button', { name: 'Complete' }).click(); await page.waitForSelector('.toast');
  check('P7 toast +35 XP', (await page.locator('.toast').first().innerText()).includes('+35 XP'));
  await page.getByRole('button', { name: 'Completed' }).click(); check('P8 appears under Completed filter', await page.locator('[data-quest="Overdue thing"]').isVisible());
  await page.locator('[data-quest="Overdue thing"]').getByRole('button', { name: 'Reopen' }).click(); await page.getByRole('button', { name: 'Active' }).click();
  await page.locator('[data-quest="Overdue thing"]').getByRole('button', { name: 'Complete' }).click(); await page.waitForTimeout(300);
  // Phase 4: the first finished quest also unlocks "First Blood" (+25 XP, once). Totals below include that single bonus.
  check('P9 reopen + complete again pays nothing', (await total()) === 35 + 25, String(await total()));

  // edit
  await nav('Missions'); await page.getByRole('button', { name: 'Edit Future thing' }).click();
  await page.locator('.quest.edit').getByLabel('Mission title').fill('Future thing (renamed)'); await page.locator('.quest.edit').getByLabel('Difficulty').selectOption('ELITE'); await page.locator('.quest.edit').getByLabel('Priority').selectOption('URGENT');
  await page.locator('.quest.edit').getByLabel('Deadline').fill(dk(1)); await page.getByRole('button', { name: 'Save changes' }).click();
  const fut = page.locator('[data-quest="Future thing (renamed)"]'); const ft = await fut.innerText();
  check('P10 edit saved (title, ELITE 150 XP, URGENT, due tomorrow)', ft.includes('ELITE · 150 XP') && ft.includes('URGENT') && ft.includes('Due tomorrow'), ft.replace(/\n/g, ' | '));
  await page.getByRole('button', { name: 'Edit No date quest' }).click(); await page.locator('.quest.edit').getByLabel('Mission title').fill(''); await page.getByRole('button', { name: 'Save changes' }).click();
  check('P11 empty title on edit rejected, stays editing', (await page.locator('.quest.edit [role=alert]').innerText()).includes('title') ); await page.getByRole('button', { name: 'Cancel' }).click();

  // delete needs confirmation, keeps XP
  await page.getByRole('button', { name: 'Delete No date quest' }).click(); check('P12 delete asks confirmation first', await page.getByRole('button', { name: 'Confirm delete No date quest' }).isVisible() && await page.locator('[data-quest="No date quest"]').count() === 1);
  await page.getByRole('button', { name: 'Keep' }).click(); check('P13 Keep cancels delete', await page.locator('[data-quest="No date quest"]').count() === 1);
  await page.getByRole('button', { name: 'Delete No date quest' }).click(); await page.getByRole('button', { name: 'Confirm delete No date quest' }).click(); check('P14 deleted', await page.locator('[data-quest="No date quest"]').count() === 0);
  await page.getByRole('button', { name: 'Completed' }).click(); await page.getByRole('button', { name: 'Delete Overdue thing' }).click(); await page.getByRole('button', { name: 'Confirm delete Overdue thing' }).click();
  check('P15 deleting a completed quest keeps its XP', (await total()) === 35 + 25, String(await total()));

  // recurring
  await nav('Missions'); await addQuest({ title: 'Daily review', diff: 'EASY', repeat: 'daily' });
  const dr = page.locator('[data-quest="Daily review"]'); check('P16 repeating quest due today with repeat badge', (await dr.innerText()).includes('Due today') && (await dr.innerText()).includes('Every day'));
  await dr.getByRole('button', { name: 'Complete' }).click(); await page.waitForSelector('.toast'); check('P17 occurrence pays +15', (await page.locator('.toast').first().innerText()).includes('+15 XP'));
  const dr2 = await page.locator('[data-quest="Daily review"]').innerText(); check('P18 stays active, next due tomorrow', dr2.includes('Due tomorrow') && !!(await page.locator('[data-quest="Daily review"]').getByRole('button', { name: 'Complete' }).count()), dr2.replace(/\n/g, ' | '));
  await page.locator('[data-quest="Daily review"]').getByRole('button', { name: 'Complete' }).click(); await page.waitForTimeout(200);
  check('P19 completing tomorrow\'s occurrence today is refused', (await page.locator('section[aria-label=Missions] [role=alert]').innerText()).includes('Not due yet'));
  check('P20 no extra XP', (await total()) === 50 + 25, String(await total()));
  await nav('Missions'); await addQuest({ title: 'Gym plan', diff: 'EASY', repeat: 'weekly', weekdays: ['Monday', 'Friday'] });
  check('P21 weekly label lists weekdays', (await page.locator('[data-quest="Gym plan"]').innerText()).includes('Every week on Mon, Fri'));

  // activities
  await nav('Activity'); await page.waitForSelector('[aria-label="Log activity"]');
  await page.getByLabel('Activity type').selectOption('problems'); await page.getByLabel('Amount').fill('5'); await page.getByLabel('Title').fill('Graph problems');
  check('P22 XP preview shows 20', (await page.getByLabel('XP preview').innerText()).includes('20 XP'));
  await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForSelector('.toast'); check('P23 +20 XP toast', (await page.locator('.toast').first().innerText()).includes('+20 XP'));
  check('P24 listed in history', await page.locator('[data-activity="Graph problems"]').isVisible());
  await page.getByLabel('Amount').fill('5'); await page.getByLabel('Title').fill('Graph problems'); await page.getByRole('button', { name: 'Log activity' }).click();
  check('P25 immediate duplicate refused', (await page.locator('[aria-label="Log activity"] [role=alert]').innerText()).includes('duplicate'));
  check('P26 only one entry exists', await page.locator('[data-activity="Graph problems"]').count() === 1);
  await page.getByLabel('Activity type').selectOption('exercise'); await page.getByLabel('Amount').fill('300'); await page.getByLabel('Title').fill('Long run'); await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForTimeout(250);
  check('P27 exercise capped at 90 XP/day', (await page.locator('[data-activity="Long run"]').innerText()).includes('+90 XP'));
  await page.getByLabel('Amount').fill('60'); await page.getByLabel('Title').fill('Second run'); check('P28 preview shows 0 left', (await page.getByLabel('XP preview').innerText()).includes('0 XP'));
  await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForTimeout(250); check('P29 capped entry still recorded with +0 XP', (await page.locator('[data-activity="Second run"]').innerText()).includes('+0 XP'));
  await page.getByLabel('Amount').fill('0'); await page.getByLabel('Title').fill('zero'); await page.getByRole('button', { name: 'Log activity' }).click(); check('P30 zero amount rejected', (await page.locator('[aria-label="Log activity"] [role=alert]').innerText()).includes('whole number'));
  await page.getByLabel('Day').fill(dk(1)).catch(() => {}); 
  // edit + delete do not change XP
  const before = await total(); await nav('Activity');
  await page.getByRole('button', { name: 'Edit Graph problems' }).click(); await page.getByLabel('Edit amount').fill('50'); await page.getByLabel('Edit title').fill('Graph problems (fixed)'); await page.getByRole('button', { name: 'Save changes' }).click();
  check('P31 edit saved', await page.locator('[data-activity="Graph problems (fixed)"]').isVisible());
  await page.getByRole('button', { name: 'Delete Graph problems (fixed)' }).click(); await page.getByRole('button', { name: 'Confirm delete Graph problems (fixed)' }).click();
  check('P32 deleted', await page.locator('[data-activity="Graph problems (fixed)"]').count() === 0);
  check('P33 edit/delete changed no XP', (await total()) === before, `${before} -> ${await total()}`);
  // persistence
  await page.goto(URL + '/activity'); await page.waitForSelector('[data-activity="Long run"]'); await page.goto(URL + '/quests'); await page.waitForSelector('[data-quest="Daily review"]');
  check('P34 data persists across reload', await page.locator('[data-quest="Gym plan"]').isVisible());
  // study still works
  await page.goto(URL + '/study'); await page.getByRole('button', { name: 'Start session' }).click(); await page.waitForSelector('[role=timer]'); await page.getByRole('button', { name: /End & claim XP/ }).click(); await page.waitForSelector('.toast');
  check('P35 study session ends without XP under 1 minute', (await page.locator('.toast').first().innerText()).includes('no XP'));
  check('P35b level-up dialog appeared when XP crossed 100', levelUps >= 1, `dismissed ${levelUps}`);
  // mobile
  await page.setViewportSize({ width: 390, height: 800 }); for (const p of ['/quests', '/activity']) { await page.goto(URL + p); await page.waitForTimeout(400); check(`P36 no horizontal overflow at 390px (${p})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), String(await page.evaluate(() => document.documentElement.scrollWidth))); }
  await page.screenshot({ path: `${OUT}/p2-mobile.png` });
  check('G no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
