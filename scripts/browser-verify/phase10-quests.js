// Phase 3 (manga programme) browser checks: Quests = create / colour / icon / archive / delete, quest selector, mid-session switch,
// live totals, per-quest time panel, persistence, 360px layout. Run: URL=http://localhost:3000 node scripts/browser-verify/phase10-quests.js
const launch = require('./launch'); const { check, done } = launch.makeChecker();
const URL = process.env.URL || 'http://localhost:3000';
(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 } });
  const errs = []; const watch = pg => { pg.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); pg.on('pageerror', e => errs.push(String(e))); pg.on('dialog', d => d.accept()); return pg; };
  let page = watch(await ctx.newPage());
  const sel = 'select[aria-label="Study category"]';
  const options = () => page.$$eval(sel + ' option', o => o.map(x => x.textContent.trim()));
  const num = async loc => Number(await loc.getAttribute('aria-valuenow'));
  await page.goto(URL + '/study'); await page.waitForSelector(sel);

  // ---- fresh state + quest management
  check('Q1 fresh install: only the protected General quest, nothing pre-created', JSON.stringify(await options()) === '["General"]', JSON.stringify(await options()));
  await page.getByRole('button', { name: 'Manage' }).click();
  check('Q2 suggested quest templates are offered, none pre-added', (await page.getByRole('button', { name: /Add suggested quest/ }).count()) === 6);
  await page.getByRole('button', { name: 'Add suggested quest Maths' }).click(); await page.getByRole('button', { name: 'Add suggested quest Coding' }).click();
  check('Q3 a used template disappears from the suggestions and the quest shows with its icon in the picker', (await page.getByRole('button', { name: 'Add suggested quest Maths' }).count()) === 0 && (await options()).some(o => o.includes('Maths') && o.includes('🧮')), JSON.stringify(await options()));
  await page.getByLabel('New category name').fill('Piano practice'); await page.getByLabel('New quest icon').selectOption('🎸'); await page.getByRole('button', { name: 'Add', exact: true }).click();
  check('Q4 custom quest with an icon is created', (await options()).some(o => o.includes('Piano practice') && o.includes('🎸')), JSON.stringify(await options()));
  await page.getByLabel('New category name').fill('piano PRACTICE'); await page.getByRole('button', { name: 'Add', exact: true }).click();
  check('Q5 duplicate name (case-insensitive) is refused, no second copy', (await options()).filter(o => /piano practice/i.test(o)).length === 1);
  await page.getByRole('button', { name: 'Edit Piano practice' }).click(); await page.getByLabel('Rename Piano practice').fill('Guitar'); await page.getByLabel('Colour for Piano practice').fill('#ff0000'); await page.getByRole('button', { name: 'Save' }).click();
  check('Q6 rename + recolour works', (await options()).some(o => o.includes('Guitar')) && !(await options()).some(o => o.includes('Piano')));
  check('Q7 General has no Delete/Archive buttons (protected)', (await page.getByRole('button', { name: 'Delete General' }).count()) === 0 && (await page.getByRole('button', { name: 'Archive General' }).count()) === 0);
  await page.getByRole('button', { name: 'Archive Guitar' }).click();
  check('Q8 archiving hides the quest from the timer picker but keeps it listed as archived', !(await options()).some(o => o.includes('Guitar')) && (await page.getByText('(archived)').count()) >= 1);
  await page.getByRole('button', { name: 'Unarchive Guitar' }).click();
  check('Q9 unarchive brings it back', (await options()).some(o => o.includes('Guitar')));

  // ---- timer: quest selected, mid-session switch, live totals
  await page.locator(sel).selectOption({ label: '🧮 Maths' }); await page.getByRole('button', { name: 'Start session' }).click();
  await page.waitForSelector('select[aria-label="Switch quest"]');
  check('Q10 running header names the selected quest', (await page.locator('.muted').filter({ hasText: /Maths · stopwatch/ }).count()) >= 1);
  const t0 = await page.locator('[data-live="today"]').textContent(); const l0 = await page.locator('[data-live="lifetime"]').textContent();
  await page.waitForTimeout(2600);
  const t1 = await page.locator('[data-live="today"]').textContent();
  check('Q11 live totals (today + all-time) are shown inside the timer and tick while running', !!t0 && !!l0 && t1 !== t0, `${t0} -> ${t1}`);
  await page.getByLabel('Switch quest').selectOption({ label: '💻 Coding' });
  check('Q12 switching quest mid-session updates the running header without ending the session', (await page.locator('.muted').filter({ hasText: /Coding · stopwatch/ }).count()) >= 1 && (await page.getByRole('button', { name: /End & claim XP/ }).count()) === 1);
  await page.waitForTimeout(3600);
  await page.getByRole('button', { name: /End & claim XP/ }).click(); await page.waitForSelector(sel);
  const hist = await page.locator('.study-aux .quest .t').allTextContents();
  check('Q13 exactly ONE session was recorded (no double entry) and it notes the extra quest', hist.length === 1 && /Maths \+1 more/.test(hist[0]), JSON.stringify(hist));
  const maths = page.locator('[data-quest="maths"] [role="progressbar"]'), coding = page.locator('[data-quest="coding"] [role="progressbar"]');
  const mv = await num(maths), cv = await num(coding);
  check('Q14 per-quest panel shows time on BOTH quests, the longer one at 100%', mv > 0 && cv === 100 && mv < 100, `maths ${mv}% coding ${cv}%`);
  check('Q15 per-quest rows show today / this week / all-time and a session count', /Today .* This week .* All-time/.test(await page.locator('[data-quest="maths"]').innerText()) && /1 session/.test(await page.locator('[data-quest="maths"]').innerText()));
  check('Q16 an untouched (renamed) quest keeps its stable id and shows zero time', (await page.locator('[data-quest="piano-practice"]').count()) === 1 && /All-time 0/.test((await page.locator('[data-quest="piano-practice"]').innerText()).replace(/\s+/g, ' ')));

  // ---- no quest selected -> General
  await page.locator(sel).selectOption({ label: 'General' }); await page.getByRole('button', { name: 'Start session' }).click(); await page.waitForTimeout(2200);
  await page.getByRole('button', { name: /End & claim XP/ }).click(); await page.waitForSelector(sel);
  const general = page.locator('[data-quest="other"] [role="progressbar"]');
  check('Q17 time with the default/General quest is recorded under General', (await num(general)) > 0);

  // ---- persistence + delete
  // Fresh page in the SAME context (IndexedDB persists): a real persistence check, and it avoids the sandbox's slow-renderer stall after long click sequences.
  await page.close(); page = watch(await ctx.newPage()); await page.goto(URL + '/study'); await page.waitForSelector(sel);
  check('Q18 quests, icons and per-quest time survive a reload', (await options()).some(o => o.includes('Guitar')) && (await num(page.locator('[data-quest="maths"] [role="progressbar"]'))) > 0);
  await page.getByRole('button', { name: 'Manage' }).click(); await page.getByRole('button', { name: 'Delete Coding' }).click();
  check('Q19 deleting a quest keeps its history by moving it to General', !(await options()).some(o => o.includes('Coding')) && (await page.locator('[data-quest="coding"]').count()) === 0 && (await num(page.locator('[data-quest="other"] [role="progressbar"]'))) === 100);

  // ---- layout + hygiene
  await page.setViewportSize({ width: 360, height: 780 }); await page.goto(URL + '/study'); await page.waitForSelector(sel); await page.getByRole('button', { name: 'Manage' }).click();
  check('Q20 no horizontal overflow at 360px with the quest manager open', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await page.evaluate(() => document.documentElement.scrollWidth + ' vs ' + window.innerWidth));
  check('Q21 nav contract unchanged: one Main nav with eight links', (await page.locator('nav[aria-label="Main"] a').count()) === 8);
  check('Q22 no console errors or warnings', errs.length === 0, JSON.stringify(errs.slice(0, 3)));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
