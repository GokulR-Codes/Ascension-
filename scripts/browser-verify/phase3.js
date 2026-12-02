// Phase 3: contribution engine in a real browser. History is imported through the real import UI, then every number on /progress
// is compared with an independent calculation made here from the same raw records.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
const pad = n => String(n).padStart(2, '0'); const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const off = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const at = (n, h, m = 0) => { const d = off(n); d.setHours(h, m, 0, 0); return d.toISOString(); };
// ---- build history: 12-day run ending -49, a 4-day current run (-3..0), one 150-min session yesterday, a quest on -2, and a record 400 days old
const acts = [], xp = [], completions = [], sessions = []; let n = 0;
const activity = (day, value = 3) => { const id = 'a' + ++n; acts.push({ id, kind: 'problems', title: 'Set ' + n, value, date: key(off(day)), createdAt: at(day, 20), xp: value * 4, notes: '' }); xp.push({ id: 'x' + n, amount: value * 4, reason: 'Problems', sourceType: 'activity', sourceId: `problems@${key(off(day))}#${id}`, timestamp: at(day, 20) }); };
for (let d = -60; d <= -49; d++) activity(d); for (const d of [-3, -2, 0]) activity(d);
sessions.push({ id: 'S-yday', categoryId: 'math', startTime: at(-1, 9), endTime: at(-1, 11, 30), activeDuration: 9000, status: 'completed', notes: 'big push', xpAwarded: 160, mode: 'stopwatch', segments: [[at(-1, 9), at(-1, 11, 30)]] });
xp.push({ id: 'xs', amount: 160, reason: 'Study: Mathematics · 2h 30m', sourceType: 'study', sourceId: 'S-yday', timestamp: at(-1, 11, 30) });
completions.push({ id: 'c1', questId: 'q1', title: 'Ship the capstone', difficulty: 'HARD', xp: 75, date: key(off(-2)), at: at(-2, 18) }); xp.push({ id: 'xq', amount: 75, reason: 'Quest: Ship the capstone', sourceType: 'quest', sourceId: 'q1', timestamp: at(-2, 18) });
acts.push({ id: 'old', kind: 'problems', title: 'ancient', value: 1, date: key(off(-400)), createdAt: at(-400, 10), xp: 4, notes: '' });
const save = { schemaVersion: 2, name: 'Tester', avatar: null, state: { quests: [], xpLog: xp, completions }, timer: { categories: [{ id: 'math', name: 'Mathematics' }, { id: 'other', name: 'Other' }], active: null, sessions }, activities: acts, achievements: [], notices: [], settings: {}, meta: {} };
// ---- independent expectation (plain JS, not the app's code)
const activeSet = new Set([...acts.map(a => a.date), ...sessions.map(s => key(new Date(s.startTime))), ...completions.map(c => c.date)]);
const inWin = [...activeSet].filter(k => k >= key(off(-364)) && k <= key(off(0)));
const sorted = [...activeSet].sort(); let longest = 0, run = 0, prev = null;
for (const k of sorted) { run = prev && Math.round((new Date(k + 'T12:00') - new Date(prev + 'T12:00')) / 864e5) === 1 ? run + 1 : 1; longest = Math.max(longest, run); prev = k; }
let cur = 0; { let d = 0; while (activeSet.has(key(off(d)))) { cur++; d--; } }
const file = path.join(OUT, 'history.json'); fs.writeFileSync(file, JSON.stringify(save));

(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL + '/progress'); await page.waitForSelector('[aria-label="Streaks"]');
  check('C1 empty state before any data', await page.getByText('Nothing recorded yet').isVisible() && (await page.locator('[data-stat=current]').innerText()).startsWith('0'));
  await page.goto(URL + '/settings'); await page.getByLabel('Import a backup file').setInputFiles(file); await page.waitForSelector('[aria-label="Import preview"]');
  await page.getByText('I understand this replaces my current data').click(); await page.getByRole('button', { name: /Replace my data/ }).click(); await page.waitForSelector('.toast');
  await page.goto(URL + '/progress'); await page.waitForSelector('button.cell');
  const stat = async s => (await page.locator(`[data-stat=${s}]`).innerText());
  check(`C2 current streak = ${cur} (today + 3 days? computed independently)`, (await stat('current')).startsWith(String(cur) + ' '), await stat('current'));
  check(`C3 longest streak = ${longest}`, (await stat('longest')).startsWith(String(longest) + ' '), await stat('longest'));
  check(`C4 active days (365) = ${inWin.length}; the 400-day-old record is excluded`, (await stat('active')) === String(inWin.length), await stat('active'));
  check('C5 study time (365) = 2h 30m', (await stat('study')) === '2h 30m', await stat('study'));
  check('C6 graph has exactly 365 day cells', (await page.locator('button.cell').count()) === 365, String(await page.locator('button.cell').count()));
  const lvl = async d => page.locator(`[data-date="${key(off(d))}"]`).getAttribute('data-level');
  check('C7 150-min day is level 4, plain activity day level 1, empty day level 0', (await lvl(-1)) === '4' && (await lvl(-60)) === '1' && (await lvl(-20)) === '0', `${await lvl(-1)} ${await lvl(-60)} ${await lvl(-20)}`);
  check('C8 quest day (quest 2pts + 12 XP activity... ) active', (await lvl(-2)) !== '0', await lvl(-2));
  check('C9 old record not drawn', (await page.locator(`[data-date="${key(off(-400))}"]`).count()) === 0);
  check('C10 cell has an accessible description', (await page.locator(`[data-date="${key(off(-1))}"]`).getAttribute('aria-label')).includes('2h 30m study'));
  check('C11 month labels drawn', (await page.locator('.heatmonths span').count()) >= 12);
  await page.screenshot({ path: `${OUT}/p3-progress.png`, fullPage: true });
  // click a day -> details from real records
  await page.locator(`[data-date="${key(off(-1))}"]`).click();
  const det = await page.locator('[aria-label="Day details"]').innerText();
  check('C12 clicking a day shows its real session', det.includes('Mathematics · 2h 30m') && det.includes('big push'), det.split('\n').slice(0, 4).join(' | '));
  check('C13 day XP total shown (160)', det.includes('160 XP earned'), det.split('\n')[2]);
  await page.locator(`[data-date="${key(off(-2))}"]`).click(); const det2 = await page.locator('[aria-label="Day details"]').innerText();
  check('C14 quest completion listed', det2.includes('Ship the capstone') && det2.includes('+75 XP'));
  await page.locator(`[data-date="${key(off(-20))}"]`).click(); check('C15 empty day says so', (await page.locator('[aria-label="Day details"]').innerText()).includes('No records on this day'));
  // keyboard
  await page.locator(`[data-date="${key(off(-1))}"]`).focus(); await page.keyboard.press('ArrowLeft');
  check('C16 ArrowLeft moves selection one week back', (await page.locator('[aria-label="Day details"] h2').getAttribute('data-day')) === key(off(-8)), await page.locator('[aria-label="Day details"] h2').getAttribute('data-day'));
  await page.keyboard.press('ArrowDown'); check('C17 ArrowDown moves one day', (await page.locator('[aria-label="Day details"] h2').getAttribute('data-day')) === key(off(-7)));
  await page.getByRole('button', { name: 'Back to today' }).click(); check('C18 back to today', (await page.locator('[aria-label="Day details"] h2').innerText()).includes('(today)'));
  // the graph follows the records: delete today's activity -> streak falls back to grace mode
  await page.goto(URL + '/activity'); const todays = page.locator('[data-activity]').first(); await page.waitForSelector('[data-activity]');
  const names = await page.locator('h3.grp').first().innerText(); check('C19 activity history lists today first', names.includes('(today)'), names);
  const t = await page.locator('h3.grp').first().locator('xpath=following-sibling::div[1]').getAttribute('data-activity');
  await page.getByRole('button', { name: `Delete ${t}`, exact: true }).click(); await page.getByRole('button', { name: `Confirm delete ${t}` }).click(); await page.waitForTimeout(300);
  await page.goto(URL + '/progress'); await page.waitForSelector('[data-stat=current]');
  check('C20 deleting today\'s only record lowers the streak (today no longer active)', (await stat('current')).startsWith(String(cur - 1) + ' ') || (await stat('current')).startsWith('3 '), await stat('current'));
  check('C21 at-risk hint shown', await page.getByText('Study or log something today to keep it').isVisible());
  check('C22 active days dropped by one', (await stat('active')) === String(inWin.length - 1), await stat('active'));
  // log something now -> lights up today, streak restored (real record -> graph)
  await page.goto(URL + '/activity'); await page.getByLabel('Amount').fill('7'); await page.getByLabel('Title').fill('Back on track'); await page.getByRole('button', { name: 'Log activity' }).click(); await page.waitForSelector('.toast'); await page.waitForTimeout(300);
  await page.goto(URL + '/progress'); await page.waitForSelector('[data-stat=current]'); check('C23 new activity restores the streak', (await stat('current')).startsWith(String(cur) + ' '), await stat('current'));
  check('C24 today cell is lit', (await lvl(0)) !== '0');
  // live timer shows up for today
  await page.goto(URL + '/study'); await page.getByRole('button', { name: 'Start session' }).click(); await page.waitForSelector('[role=timer]'); await page.goto(URL + '/progress'); await page.locator(`[data-date="${key(off(0))}"]`).click();
  check('C25 running session appears in today details', (await page.locator('[aria-label="Day details"]').innerText()).includes('running now'));
  // mobile
  await page.setViewportSize({ width: 390, height: 800 }); await page.goto(URL + '/progress'); await page.waitForSelector('button.cell'); await page.waitForTimeout(300);
  check('C26 mobile: page does not scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), String(await page.evaluate(() => document.documentElement.scrollWidth)));
  const sc = await page.locator('.heatwrap').evaluate(e => ({ sw: e.scrollWidth, cw: e.clientWidth, sl: e.scrollLeft }));
  check('C27 mobile: graph scrolls inside its own box, starting at today', sc.sw > sc.cw && sc.sl > 0, JSON.stringify(sc));
  await page.screenshot({ path: `${OUT}/p3-mobile.png` });
  check('G no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
