const launch = require('./launch');   // shared launcher (works with the bundled Chromium); was playwright's default browser
const URL = process.env.URL || 'http://localhost:3000';
let pass = 0, fail = 0; const check = (n, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  -> ' + extra : ''}`); };
const opts = async page => page.$$eval('select[aria-label="Study category"] option', o => o.map(x => x.textContent.trim()));
(async () => {
  const browser = await launch();
  // ---------- 1. brand-new user
  { const ctx = await browser.newContext(); const page = await ctx.newPage(); const errs = [], bad = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); page.on('pageerror', e => errs.push(String(e)));
    page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    await page.goto(URL + '/'); await page.getByLabel('Character name').waitFor();
    const src = await page.$eval('.avatar img', i => ({ src: i.getAttribute('src'), w: i.naturalWidth }));
    check('1a default portrait is the neutral SVG and it renders', src.src === '/avatar-default.svg' && src.w > 0, JSON.stringify(src));
    const body = await page.textContent('body'); check('1b no "GATE" text on dashboard', !/\bGATE\b/.test(body));
    await page.goto(URL + '/study'); await page.waitForSelector('select[aria-label="Study category"]');
    const o = await opts(page); check('1c fresh install has only the "Other" subject', o.length === 1 && o[0] === 'General', JSON.stringify(o));
    const raw = await (await page.request.get(URL + '/avatar-default.jpg')).status(); check('1d old personal photo URL no longer served (404)', raw === 404, 'status ' + raw);
    check('1e no console errors/warnings, no failed requests (except the intentional 404 probe)', errs.length === 0 && bad.every(b => b.includes('avatar-default.jpg')), JSON.stringify({ errs, bad }));
    await ctx.close(); }
  // ---------- 2. existing user with old subjects: must be preserved
  { const ctx = await browser.newContext(); const page = await ctx.newPage();
    const save = { name: 'Tester', avatar: null, state: { quests: [{ id: 'q1', title: 'Old quest', difficulty: 'EASY', xpReward: 15, status: 'open', createdAt: new Date().toISOString() }], xpLog: [] },
      timer: { categories: [{ id: 'legacy', name: 'Legacy Subject' }, { id: 'other', name: 'Other' }], active: null, sessions: [] } };
    await ctx.addInitScript(s => { if (!localStorage.getItem('ascension:v1') && !sessionStorage.getItem('seeded')) { localStorage.setItem('ascension:v1', JSON.stringify(s)); sessionStorage.setItem('seeded', '1'); } }, save);
    await page.goto(URL + '/study'); await page.waitForSelector('select[aria-label="Study category"]');
    const o = await opts(page); check('2a existing user keeps their saved subjects (nothing silently deleted)', o.includes('Legacy Subject') && o.length === 2, JSON.stringify(o));
    check('2b existing user keeps first saved subject as the default selection', (await page.$eval('select[aria-label="Study category"]', s => s.options[s.selectedIndex].textContent.trim())) === 'Legacy Subject');
    // ---------- 3. fresh start flow
    await page.goto(URL + '/settings'); await page.getByRole('button', { name: /Reset to fresh start/ }).click();
    const dlg = page.getByRole('alertdialog'); await dlg.waitFor(); const btn = dlg.getByRole('button', { name: 'Reset now' });
    check('3a reset button disabled until phrase typed', await btn.isDisabled());
    await dlg.getByLabel('Type START FRESH to confirm').fill('start fresh'); check('3b wrong-case phrase keeps it disabled', await btn.isDisabled());
    await dlg.getByLabel('Type START FRESH to confirm').fill('START FRESH'); check('3c exact phrase enables it', await btn.isEnabled());
    await btn.click(); await page.getByText('Fresh start. Your previous data was saved as a snapshot.').waitFor();
    await page.waitForTimeout(400);
    check('3d snapshot of the old data exists (pre-reset)', (await page.textContent('body')).includes('pre-reset'));
    await page.goto(URL + '/study'); await page.waitForSelector('select[aria-label="Study category"]'); const o2 = await opts(page);
    check('3e after reset: empty profile, only "Other"', o2.length === 1 && o2[0] === 'General', JSON.stringify(o2));
    await page.goto(URL + '/quests'); check('3f after reset: old quest gone', !(await page.textContent('body')).includes('Old quest'));
    await ctx.close(); }
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
