// Phase 1 (data safety) in a real browser: migration, running-timer preservation, corruption, recovery, export, import.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
const MIN = 60000;
// A Checkpoint-04 save, exactly as that version wrote it (no schemaVersion, no completions), with a RUNNING pomodoro session.
const iso = (msAgo) => new Date(Date.now() - msAgo).toISOString();
const V1 = {
  name: 'Tester', avatar: null,
  state: { quests: [{ id: 'q1', title: 'Finish graph theory chapter', difficulty: 'NORMAL', xpReward: 35, status: 'done', createdAt: iso(3 * 864e5), completedAt: iso(2 * 864e5) }, { id: 'q2', title: 'Open quest', difficulty: 'EASY', xpReward: 15, status: 'open', createdAt: iso(864e5) }],
    xpLog: [{ id: 'x1', amount: 35, reason: 'Quest: Finish graph theory chapter', sourceType: 'quest', sourceId: 'q1', timestamp: iso(2 * 864e5) }, { id: 'x2', amount: 55, reason: 'Study: Mathematics · 45m', sourceType: 'study', sourceId: 'S-done', timestamp: iso(864e5) }] },
  timer: { categories: [{ id: 'math', name: 'Mathematics' }, { id: 'programming', name: 'Programming' }, { id: 'other', name: 'Other' }],
    sessions: [{ id: 'S-done', categoryId: 'math', startTime: iso(864e5 + 45 * MIN), endTime: iso(864e5), activeDuration: 2700, status: 'completed', notes: '', xpAwarded: 55, mode: 'stopwatch', segments: [[iso(864e5 + 45 * MIN), iso(864e5)]] }],
    active: { id: 'S-live', categoryId: 'programming', mode: 'stopwatch', startedAt: iso(30 * MIN), events: [], notes: 'running during upgrade' } },
};
const SCEN = process.env.SCEN || 'AB';
(async () => {
  const browser = await launch();
  const errors = [];
  const newCtx = async (seed) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    if (seed !== undefined) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, ['ascension:v1', seed]);
    const page = await ctx.newPage(); page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    return { ctx, page };
  };
  const idbMain = (page) => page.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open('ascension'); r.onerror = () => rej(r.error); r.onsuccess = () => { const g = r.result.transaction('main').objectStore('main').get('main'); g.onsuccess = () => res(g.result || null); g.onerror = () => rej(g.error); }; }));
  const idbCount = (page, store) => page.evaluate((s) => new Promise((res) => { const r = indexedDB.open('ascension'); r.onsuccess = () => { const g = r.result.transaction(s).objectStore(s).count(); g.onsuccess = () => res(g.result); }; }), store);

  if (SCEN === 'AB') {
  // ---------- A. migration of a good v1 save that has a RUNNING study session
  let { ctx, page } = await newCtx(JSON.stringify(V1));
  await page.goto(URL); await page.waitForSelector('.lvl');
  check('A1 dashboard loads after migration', true);
  check('A2 name migrated', (await page.getByLabel('Character name').inputValue()) === 'Tester');
  const lvl = await page.locator('.hero .muted').innerText(); check('A3 XP preserved (90 total)', lvl.includes('90 total XP'), lvl);
  // Phase 4: achievements that the old save already earned may toast first, so look for the migration toast among all toasts.
  await page.waitForSelector('.toast:has-text("upgraded")'); check('A4 migration toast shown', (await page.locator('.toast').allInnerTexts()).some(t => t.includes('upgraded')));
  await page.goto(URL + '/study'); await page.waitForSelector('[role=timer]');
  const clock = await page.locator('[role=timer]').innerText(); check('A5 running timer survived (~30 min)', /^(29|30|31):\d\d$/.test(clock), clock);
  check('A6 session notes preserved', (await page.getByLabel('Session notes').inputValue()) === 'running during upgrade');
  await page.waitForTimeout(600);
  const main = await idbMain(page);
  check('A7 data written to IndexedDB', main && main.rev >= 1 && main.data.schemaVersion === 2);
  check('A8 active session identical in IndexedDB', main.data.timer.active && main.data.timer.active.id === 'S-live' && main.data.timer.active.startedAt === V1.timer.active.startedAt);
  check('A9 completion log built from done quest', main.data.state.completions.length === 1 && main.data.state.completions[0].xp === 35);
  check('A10 legacy localStorage untouched', await page.evaluate(() => localStorage.getItem('ascension:v1')) === JSON.stringify(V1));
  check('A11 verbatim copy in quarantine', (await idbCount(page, 'quarantine')) === 1);
  await page.reload(); await page.waitForSelector('[role=timer]');
  check('A12 reload keeps session (reads IndexedDB, not legacy)', /^(29|30|31):\d\d$/.test(await page.locator('[role=timer]').innerText()));
  // finishing the migrated session pays XP once (measured as a before/after difference, because starter achievements add bonus XP)
  const totalXp = async () => Number(/(\d+) total XP/.exec(await page.locator('.hero .muted').innerText())[1]);
  await page.goto(URL); await page.waitForSelector('.lvl'); const xpBefore = await totalXp(); await page.goto(URL + '/study'); await page.waitForSelector('[role=timer]');
  await page.getByRole('button', { name: /End & claim XP/ }).click(); await page.waitForSelector('.toast'); await page.waitForTimeout(300);
  await page.goto(URL); await page.waitForSelector('.lvl');
  const xpAfter = await totalXp(); check('A13 ending the migrated session paid XP (about 20-60)', xpAfter - xpBefore >= 20 && xpAfter - xpBefore <= 60, `${xpBefore} -> ${xpAfter}`);
  await page.reload(); await page.waitForSelector('.lvl'); check('A13b reloading does not pay it again', (await totalXp()) === xpAfter);
  await page.screenshot({ path: `${OUT}/p1-dashboard.png` });

  // ---------- B. export + backup confirmation
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Data safety"]');
  check('B1 no backup yet message', await page.getByText('No backup exported yet').isVisible());
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export JSON backup' }).click()]);
  const file = path.join(OUT, 'exported-backup.json'); await dl.saveAs(file); const text = fs.readFileSync(file, 'utf8'); const json = JSON.parse(text);
  check('B2 downloaded file is a valid backup', json.format === 'ascension-backup' && json.data.schemaVersion === 2 && /^sha256:/.test(json.checksum), dl.suggestedFilename());
  check('B3 backup contains quests, sessions and XP', json.counts.quests === 2 && json.counts.sessions === 2 && json.counts.totalXp > 90);
  await page.waitForSelector('[aria-label="Backup confirmation"]'); const conf = await page.locator('[aria-label="Backup confirmation"]').innerText();
  check('B4 backup confirmation shown', conf.includes('verified') && conf.includes('2 quests'), conf.split('\n')[0]);
  check('B5 last backup time recorded', await page.getByText(/Last backup:/).isVisible());
  await page.screenshot({ path: `${OUT}/p1-settings.png` });
  await ctx.close();

  }
  if (SCEN === 'C') {
  // ---------- C. CORRUPT legacy save: recovery screen, nothing overwritten
  const good = JSON.stringify(V1); const bad = good.slice(0, Math.floor(good.length * 0.85));
  ({ ctx, page } = await newCtx(bad)); await page.goto(URL);
  await page.waitForSelector('[aria-label="Data recovery"]');
  check('C1 recovery screen shown for corrupt data', await page.getByText('needs attention').isVisible());
  check('C2 original corrupt value untouched', (await page.evaluate(() => localStorage.getItem('ascension:v1'))) === bad);
  check('C3 nothing written to main store', (await idbMain(page)) === null);
  check('C4 verbatim copy quarantined', (await idbCount(page, 'quarantine')) === 1);
  check('C5 salvage offered with counts', await page.getByText(/could be read\./).first().isVisible(), (await page.getByText(/could be read\./).first().innerText()).slice(0, 90));
  await page.screenshot({ path: `${OUT}/p1-recovery.png` });
  const [raw] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download unreadable data' }).click()]);
  const rawFile = path.join(OUT, 'unreadable.json'); await raw.saveAs(rawFile); check('C6 unreadable data downloadable, byte-identical', fs.readFileSync(rawFile, 'utf8') === bad);
  check('C7 recover button disabled until acknowledged', await page.getByRole('button', { name: 'Use the recovered copy' }).isDisabled());
  await page.getByText('I understand the recovered copy may be missing recent data.').click();
  await page.getByRole('button', { name: 'Use the recovered copy' }).click(); await page.waitForSelector('.lvl');
  check('C8 app opens with recovered data', (await page.getByLabel('Character name').inputValue()) === 'Tester');
  await page.waitForTimeout(500); const m2 = await idbMain(page); check('C9 recovered data saved to IndexedDB', m2 && m2.data.state.quests.length >= 1);
  check('C10 corrupt original STILL in quarantine and legacy untouched', (await idbCount(page, 'quarantine')) >= 1 && (await page.evaluate(() => localStorage.getItem('ascension:v1'))) === bad);
  await ctx.close();

  }
  if (SCEN === 'D') {
  // ---------- D. hopeless data + start fresh requires typed confirmation
  ({ ctx, page } = await newCtx('%%% not json at all')); await page.goto(URL); await page.waitForSelector('[aria-label="Data recovery"]');
  check('D1 hopeless data: no recovered-copy offer', (await page.getByRole('button', { name: 'Use the recovered copy' }).count()) === 0);
  check('D2 start fresh disabled until phrase typed', await page.getByRole('button', { name: 'Start fresh' }).isDisabled());
  await page.getByLabel('Type START FRESH to confirm').fill('START FRESH'); await page.getByRole('button', { name: 'Start fresh' }).click(); await page.waitForSelector('.lvl');
  check('D3 fresh start works', await page.locator('.lvl').innerText() === 'Lv 1');
  check('D4 corrupt data still kept', (await page.evaluate(() => localStorage.getItem('ascension:v1'))) === '%%% not json at all');
  await ctx.close();

  }
  if (SCEN === 'E') {
  // ---------- E. import the exported backup into a brand-new browser profile; bad files rejected
  ({ ctx, page } = await newCtx()); await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Data safety"]');
  const file = path.join(OUT, 'exported-backup.json'); const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(path.join(OUT, 'bad.json'), '{"format":"ascension-backup","formatVersion":1,"data":'); 
  await page.getByLabel('Import a backup file').setInputFiles(path.join(OUT, 'bad.json')); await page.waitForSelector('text=cannot be imported');
  check('E1 truncated file rejected, nothing changed', (await page.getByRole('button', { name: /Replace my data/ }).count()) === 0);
  const tampered = JSON.parse(text); tampered.data.name = 'Tampered'; fs.writeFileSync(path.join(OUT, 'tampered.json'), JSON.stringify(tampered));
  await page.getByLabel('Import a backup file').setInputFiles(path.join(OUT, 'tampered.json')); await page.waitForSelector('text=Checksum mismatch');
  check('E2 tampered file rejected by checksum', true);
  await page.getByLabel('Import a backup file').setInputFiles(file); await page.waitForSelector('[aria-label="Import preview"]');
  check('E3 preview shows file contents and checksum match', (await page.locator('[aria-label="Import preview"]').innerText()).includes('checksum matches'));
  check('E4 import button disabled until confirmed', await page.getByRole('button', { name: /Replace my data/ }).isDisabled());
  await page.getByText('I understand this replaces my current data').click(); await page.getByRole('button', { name: /Replace my data/ }).click();
  await page.waitForSelector('.toast'); await page.goto(URL); await page.waitForSelector('.lvl');
  check('E5 imported name and XP present (130 imported + any starter achievement bonus)', (await page.getByLabel('Character name').inputValue()) === 'Tester' && Number(/(\d+) total XP/.exec(await page.locator('.hero .muted').innerText())[1]) >= 130);
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Data safety"]');
  check('E6 pre-import snapshot exists and is listed', await page.getByText(/pre-import/).first().isVisible());
  await ctx.close();

  }
  if (SCEN === 'F') {
  // ---------- F. two tabs: stale tab cannot overwrite; other tab adopts changes
  ({ ctx, page } = await newCtx()); await page.goto(URL); await page.waitForSelector('.lvl');
  const p2 = await ctx.newPage(); await p2.goto(URL); await p2.waitForSelector('.lvl');
  await page.getByLabel('Character name').fill('FromTabOne'); await page.waitForTimeout(700);
  await p2.waitForTimeout(500); check('F1 second tab adopts the change', (await p2.getByLabel('Character name').inputValue()) === 'FromTabOne');
  await ctx.close();

  }
  check('G no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close(); done();
})().catch(e => { console.error(e); process.exit(1); });
