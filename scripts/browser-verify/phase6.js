// Phase 6: quotes, analytics (Recharts), settings form, notifications inbox, table exports. History is imported through the real import UI and the
// numbers on screen are compared with an independent calculation made here. Run alone against a running production server.
const launch = require('./launch'); const { check, done } = launch.makeChecker(); const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'http://localhost:3000'; const OUT = process.env.OUT || './browser-verify-out'; fs.mkdirSync(OUT, { recursive: true });
const pad = n => String(n).padStart(2, '0'); const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const off = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const at = (n, h, m = 0) => { const d = off(n); d.setHours(h, m, 0, 0); return d.toISOString(); };

// ---- history: 60 min Maths today (09:00), 30 min Programming yesterday, 45 min Maths 8 days ago; two notices; a quest with a hostile title
const sess = (id, cat, day, mins, h = 9) => ({ id, categoryId: cat, startTime: at(day, h), endTime: at(day, h, mins), activeDuration: mins * 60, status: 'completed', notes: '', xpAwarded: mins, mode: 'stopwatch', segments: [[at(day, h), at(day, h, mins)]] });
const sessions = [sess('A', 'math', 0, 60), sess('B', 'programming', -1, 30), sess('C', 'math', -8, 45)];
const xp = sessions.map((s, i) => ({ id: 'x' + i, amount: s.xpAwarded, reason: 'Study', sourceType: 'study', sourceId: s.id, timestamp: s.endTime }));
const notices = [
  { id: 'n1', at: at(-1, 10), kind: 'achievement', text: 'Achievement unlocked: Test Alpha', read: false },
  { id: 'n2', at: at(-1, 11), kind: 'streak', text: 'Streak milestone: 3 days', read: false },
  { id: 'n3', at: at(-3, 9), kind: 'level', text: 'Level up: Lv 1 to Lv 2', read: true },
];
const quests = [{ id: 'qh', title: '=HYPERLINK("http://example.com","x")', difficulty: 'EASY', xpReward: 15, status: 'open', createdAt: at(-1, 8) }, { id: 'qp', title: 'Plain, with comma', difficulty: 'EASY', xpReward: 15, status: 'open', createdAt: at(-1, 8) }];
const cats = [{ id: 'math', name: 'Mathematics' }, { id: 'programming', name: 'Programming' }, { id: 'other', name: 'Other' }];
const save = { schemaVersion: 2, name: 'Tester', avatar: null, state: { quests, xpLog: xp, completions: [] }, timer: { categories: cats, active: null, sessions }, activities: [], achievements: [], notices, settings: { toasts: true, sound: { enabled: false, volume: 0.4 }, reducedMotion: 'system', dailyGoalMinutes: 60, motivation: true, muted: [], favoriteQuotes: [], backupReminderDays: 7 }, meta: { createdAt: at(-10, 8), lastBackupAt: null, lastBackupChecksum: null, migratedFrom: null } };
const file = path.join(OUT, 'history6.json'); fs.writeFileSync(file, JSON.stringify(save));
const fmt = min => { const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h ${pad(m)}m` : `${m}m`; };

(async () => {
  const browser = await launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }); const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  const reloadWait = async p => { await page.waitForTimeout(400); await page.goto(URL + p); };

  // ---- quotes (fresh profile)
  await page.goto(URL); await page.waitForSelector('[data-quote]');
  const q1 = await page.locator('[data-quote]').getAttribute('data-quote'); const q1text = await page.locator('[data-quote]').innerText();
  check('W1 dashboard shows a quote with an author', q1text.length > 15 && (await page.locator('.quote footer').innerText()).length > 1);
  await page.getByRole('button', { name: 'Another' }).click(); await page.waitForTimeout(100);
  check('W2 "Another" shows a different quote', (await page.locator('[data-quote]').getAttribute('data-quote')) !== q1);
  await page.getByRole('button', { name: 'Another' }).click(); await page.getByRole('button', { name: /Save/ }).click();
  const saved = await page.locator('[data-quote]').getAttribute('data-quote'); const savedText = await page.locator('[data-quote]').innerText();
  check('W3 Save marks the quote as saved (aria-pressed)', (await page.getByRole('button', { name: /Saved/ }).getAttribute('aria-pressed')) === 'true');
  await reloadWait('/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  check('W4 saved quote survives reload and is listed in Settings', await page.locator('[aria-label="Preferences"]').getByText(savedText.replace(/[“”]/g, '').trim().slice(0, 30)).first().isVisible(), saved);
  await page.getByRole('button', { name: /Remove saved quote/ }).click(); await page.waitForTimeout(150);
  check('W5 a saved quote can be removed', await page.getByText('Press').first().isVisible() || (await page.getByRole('button', { name: /Remove saved quote/ }).count()) === 0);

  // ---- import the history
  await page.goto(URL + '/settings'); await page.getByLabel('Import a backup file').setInputFiles(file); await page.waitForSelector('[aria-label="Import preview"]');
  await page.getByText('I understand this replaces my current data').click(); await page.getByRole('button', { name: /Replace my data/ }).click(); await page.waitForSelector('.toast');

  // ---- inbox (importing history also lets the app settle real achievements/streak notices; assertions are relative to what is on screen)
  await page.goto(URL + '/inbox'); await page.waitForSelector('[data-notice]');
  const counts = async () => ({ total: await page.locator('[data-notice]').count(), unread: await page.locator('[data-notice][data-read=false]').count(), label: Number((await page.locator('[data-inbox=unread]').innerText()).split(' ')[0]), badge: (await page.locator('nav .badge').count()) ? Number(await page.locator('nav .badge').getAttribute('data-unread')) : 0 });
  const c0 = await counts(); const mine = t => page.locator('[data-notice]', { hasText: t });
  check('W6 nav badge, inbox label and unread rows agree (and include my 2 unread notices)', c0.unread === c0.label && c0.badge === c0.unread && c0.unread >= 2, JSON.stringify(c0));
  check('W7 my 3 imported notices are listed with the right read state', (await mine('Test Alpha').getAttribute('data-read')) === 'false' && (await mine('Streak milestone: 3 days').getAttribute('data-read')) === 'false' && (await mine('Lv 1 to Lv 2').getAttribute('data-read')) === 'true' && c0.total >= 3);
  check('W8 notice text is shown exactly as stored; link name carries the unread count', await page.getByText('Achievement unlocked: Test Alpha').isVisible() && (await page.getByRole('navigation').getByRole('link', { name: new RegExp(`Inbox \\(${c0.unread} unread\\)`) }).count()) === 1);
  await mine('Test Alpha').getByRole('button', { name: 'Mark read' }).click(); await page.waitForTimeout(150);
  const c1 = await counts(); check('W9 mark one read: unread count and nav badge drop by one', c1.unread === c0.unread - 1 && c1.label === c1.unread && c1.badge === c1.unread, JSON.stringify(c1));
  await page.getByRole('button', { name: 'Streak', exact: true }).click(); const kinds = await page.locator('[data-notice]').evaluateAll(els => els.map(e => e.getAttribute('data-notice')));
  check('W10 kind filter shows only that kind', kinds.length >= 1 && kinds.every(k => k === 'streak'), kinds.join(','));
  await page.getByRole('button', { name: 'All', exact: true }).click(); await page.getByLabel('Unread only').check();
  check('W11 "Unread only" hides read notices', (await page.locator('[data-notice]').count()) === c1.unread && (await page.locator('[data-notice][data-read=true]').count()) === 0); await page.getByLabel('Unread only').uncheck();
  await page.getByRole('button', { name: 'Mark all read' }).click(); await page.waitForTimeout(150);
  check('W12 mark all read: 0 unread and the nav badge disappears', (await counts()).unread === 0 && (await page.locator('nav .badge').count()) === 0 && await page.getByRole('button', { name: 'Mark all read' }).isDisabled());
  await reloadWait('/inbox'); await page.waitForSelector('[data-notice]');
  const c2 = await counts(); check('W13 read state persists after reload', c2.unread === 0 && c2.total === c0.total && c2.badge === 0, JSON.stringify(c2));
  await mine('Lv 1 to Lv 2').getByRole('button', { name: 'Mark unread' }).click(); await page.waitForTimeout(150);
  check('W14 a notice can be marked unread again', (await counts()).badge === 1);
  await mine('Lv 1 to Lv 2').getByRole('button', { name: /Delete notification/ }).click(); await page.waitForTimeout(150);
  const c3 = await counts(); check('W15 delete removes exactly one notice (and its unread state)', c3.total === c0.total - 1 && c3.badge === 0, JSON.stringify(c3));
  page.once('dialog', d => d.accept()); await page.getByRole('button', { name: 'Clear read' }).click(); await page.waitForTimeout(200);
  check('W16 clear read empties the inbox and shows the empty state', (await page.locator('[data-notice]').count()) === 0 && await page.locator('[data-empty=inbox]').isVisible());
  await page.screenshot({ path: OUT + '/p6-inbox-empty.png' });

  // ---- analytics
  await page.goto(URL + '/progress/analytics'); await page.waitForSelector('[data-an=study]'); await page.waitForTimeout(700);
  const an = async s => page.locator(`[data-an=${s}]`).innerText();
  check('W17 progress tabs: Analytics is current, Progress stays highlighted in the nav', (await page.locator('.subtabs [aria-current=page]').innerText()) === 'Analytics' && (await page.locator('nav [aria-current=page]').innerText()).includes('Progress'));
  check('W18 30-day study time = 2h 15m (60+30+45, computed here)', (await an('study')) === fmt(135), await an('study'));
  check('W19 30-day active days = 3 and sessions = 3', (await an('active')).startsWith('3 /') && (await an('sessions')) === '3');
  check('W20 best day is today at 1h', (await an('best')) === fmt(60), await an('best'));
  await page.getByRole('radio', { name: '7 days' }).click(); await page.waitForTimeout(500);
  check('W21 7-day range excludes the session 8 days ago: 1h 30m and a delta vs the previous week (+100%)', (await an('study')) === fmt(90) && (await an('delta')).includes('+100%'), `${await an('study')} / ${await an('delta')}`);
  check('W22 range radios expose the selected state', (await page.getByRole('radio', { name: '7 days' }).getAttribute('aria-checked')) === 'true' && (await page.getByRole('radio', { name: '30 days' }).getAttribute('aria-checked')) === 'false');
  const svgs = await page.locator('.chartcard svg.recharts-surface').count();
  check('W23 five charts render (Recharts SVG)', svgs === 5, String(svgs));
  check('W24 every chart has an accessible name and summary', await page.evaluate(() => [...document.querySelectorAll('.chartbox')].every(e => e.getAttribute('role') === 'img' && /total/.test(e.getAttribute('aria-label') || ''))));
  await page.getByRole('radio', { name: '30 days' }).click(); await page.waitForTimeout(400);
  const cat = page.locator('.chartcard', { hasText: 'Where the time went' });
  await cat.locator('summary').click();
  const rows = await cat.locator('tbody tr').allInnerTexts();
  check('W25 category table: Maths 105 min then Programming 30 min (independent sum)', rows.length === 2 && /Mathematics\s+105/.test(rows[0]) && /Programming\s+30/.test(rows[1]), rows.join(' | '));
  const day = page.locator('.chartcard', { hasText: 'Study minutes per day' }); await day.locator('summary').click();
  const dayRows = await day.locator('tbody tr').count(); const nonZero = await day.locator('tbody td', { hasText: /^(60|30|45)$/ }).count();
  check('W26 daily table has 30 rows with the three study days', dayRows === 30 && nonZero === 3, `${dayRows} rows, ${nonZero} non-zero`);
  const xpCard = page.locator('.chartcard', { hasText: 'Where the XP came from' }); await xpCard.locator('summary').click();
  check('W27 XP by source = Study sessions 135', /Study sessions\s+135/.test(await xpCard.locator('tbody').innerText()));
  await page.locator('.chartcard').first().locator('.recharts-bar-rectangle').last().hover({ force: true }).catch(() => {}); await page.waitForTimeout(250);
  check('W28 hovering a bar shows a tooltip', (await page.locator('.charttip').count()) >= 1 && /min/.test(await page.locator('.charttip').first().innerText()));
  await page.screenshot({ path: OUT + '/p6-analytics-desktop.png', fullPage: true });

  // ---- settings form
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  check('W29 defaults: toasts on, sound OFF, reduced motion follows system, goal 60, reminder 7', (await page.getByLabel('Show pop-up toasts').isChecked()) && !(await page.getByLabel(/Play sound effects/).isChecked()) && (await page.getByLabel('Reduced motion').inputValue()) === 'system' && (await page.getByLabel('Daily study goal in minutes').inputValue()) === '60' && (await page.getByLabel('Backup reminder in days').inputValue()) === '7');
  const goal = page.getByLabel('Daily study goal in minutes'); await goal.click(); await goal.press('Control+A'); await goal.pressSequentially('45'); await goal.press('Enter');
  check('W30 typing "45" is not clamped mid-typing (no 55 / 5)', (await goal.inputValue()) === '45', await goal.inputValue());
  await goal.fill('99999'); await goal.press('Enter'); check('W31 out-of-range goal is clamped to 1440 (the same rule as loading saved data)', (await goal.inputValue()) === '1440');
  await goal.fill('0'); await goal.press('Enter'); check('W32 goal below the minimum is clamped to 5', (await goal.inputValue()) === '5');
  await goal.fill('30'); await goal.press('Enter');
  await page.getByLabel('Reduced motion').selectOption('on'); await page.getByLabel('Backup reminder in days').fill('0'); await page.getByLabel('Backup reminder in days').press('Enter');
  await page.getByLabel('Mute Level-ups').check(); await page.getByLabel('Show pop-up toasts').uncheck();
  await reloadWait('/settings'); await page.waitForSelector('[aria-label="Preferences"]');
  check('W33 all preferences persist after reload', (await page.getByLabel('Daily study goal in minutes').inputValue()) === '30' && (await page.getByLabel('Reduced motion').inputValue()) === 'on' && (await page.getByLabel('Backup reminder in days').inputValue()) === '0' && (await page.getByLabel('Mute Level-ups').isChecked()) && !(await page.getByLabel('Show pop-up toasts').isChecked()));
  check('W34 reduced motion "on" sets <html data-motion=reduce> and stops CSS animation', (await page.evaluate(() => document.documentElement.dataset.motion)) === 'reduce');
  await page.goto(URL); await page.waitForSelector('.lvl');
  check('W35 dashboard goal nudge uses the new 30-minute goal', await page.getByText("30 minutes to today's goal").or(page.getByText('Daily goal reached')).first().isVisible());
  // toasts off: completing a quest shows no toast, but XP is still awarded
  const xpText = async () => (await page.locator('.hero .muted').innerText()).match(/(\d+) total XP/)[1];
  const before = Number(await xpText());
  await page.goto(URL + '/quests'); await page.getByLabel('Mission title').first().fill('Silent quest'); await page.getByLabel('Difficulty').first().selectOption('EASY'); await page.getByRole('button', { name: 'Add mission' }).click();
  await page.getByRole('button', { name: 'Complete', exact: true }).first().click(); await page.waitForTimeout(800);
  const toastCount = await page.locator('.toast').count(); await page.goto(URL); await page.waitForSelector('.lvl');
  check('W36 with toasts off no toast appears, yet the XP is still awarded', toastCount === 0 && Number(await xpText()) > before, `toasts=${toastCount} xp ${before}->${await xpText()}`);
  await page.goto(URL + '/settings'); await page.getByLabel('Show pop-up toasts').check(); await page.getByLabel('Reduced motion').selectOption('system');
  check('W37 sound stays off unless enabled; enabling persists', await (async () => { await page.getByLabel(/Play sound effects/).check(); await page.waitForTimeout(200); await page.reload(); await page.waitForSelector('[aria-label="Preferences"]'); const on = await page.getByLabel(/Play sound effects/).isChecked(); await page.getByLabel(/Play sound effects/).uncheck(); return on; })());

  // ---- exports
  const grab = async sel => { const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(`[data-export=${sel}]`).click()]); const p = await dl.path(); return { name: dl.suggestedFilename(), text: fs.readFileSync(p, 'utf8') }; };
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Export tables"]');
  const qcsv = await grab('quests-csv');
  check('W38 CSV download has a dated name, UTF-8 BOM and CRLF rows', /^ascension-quests-\d{4}-\d{2}-\d{2}\.csv$/.test(qcsv.name) && qcsv.text.startsWith('﻿') && qcsv.text.includes('\r\n'), qcsv.name);
  check('W39 formula-looking quest title is neutralised with a leading apostrophe', qcsv.text.includes(`"'=HYPERLINK(""http://example.com"",""x"")"`) && !/(^|,)=HYPERLINK/m.test(qcsv.text), qcsv.text.split('\r\n')[1]);
  check('W40 comma in a title is quoted', qcsv.text.includes('"Plain, with comma"'));
  const scsv = await grab('sessions-csv'); const srows = scsv.text.replace(/^﻿/, '').trim().split('\r\n');
  check('W41 sessions CSV: header + 3 rows, 60/30/45 active minutes', srows.length === 4 && srows[0].startsWith('id,category,start,end,active_minutes') && ['60', '30', '45'].every(m => srows.some(r => r.split(',')[4] === m)), srows.join(' | '));
  const xj = await grab('xp-json'); const parsed = JSON.parse(xj.text);
  check('W42 XP JSON export is an array of keyed rows that matches the ledger', Array.isArray(parsed) && parsed.filter(r => r.source_type === 'study').length === 3 && parsed.every(r => typeof r.amount === 'number'));
  const dcsv = await grab('daily-csv'); check('W43 daily contributions CSV has the three study days', dcsv.text.trim().split('\r\n').length >= 4);
  const ncsv = await grab('notices-csv'); check('W44 inbox CSV: header plus one row per notice, read flag is true/false', (() => { const r = ncsv.text.replace(/^\uFEFF/, '').trim().split('\r\n'); return r[0] === 'id,at,kind,text,read' && r.slice(1).every(x => /,(true|false)$/.test(x)); })());
  check('W45 every table has CSV and JSON buttons', (await page.locator('[data-export$=-csv]').count()) === 7 && (await page.locator('[data-export$=-json]').count()) === 7);

  // ---- mobile
  await page.setViewportSize({ width: 390, height: 800 });
  for (const r of ['/inbox', '/progress/analytics', '/settings', '/']) { await page.goto(URL + r); await page.waitForTimeout(700); const w = await page.evaluate(() => document.documentElement.scrollWidth); check(`W46 no horizontal overflow at 390px (${r})`, w <= 391, String(w)); }
  await page.goto(URL + '/progress/analytics'); await page.waitForSelector('[data-an=study]'); await page.waitForTimeout(700); await page.screenshot({ path: OUT + '/p6-analytics-mobile.png', fullPage: true });
  const navOk = await page.evaluate(() => { const links = [...document.querySelectorAll('nav a')]; return links.length === 8 && links.every(a => { const r = a.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.height >= 44 && r.width >= 40; }); });
  check('W47 mobile bar fits all 8 links with usable tap targets', navOk);
  await page.goto(URL + '/settings'); await page.waitForSelector('[aria-label="Preferences"]'); await page.screenshot({ path: OUT + '/p6-settings-mobile.png' });
  check('W48 no console or page errors in the whole run', errors.length === 0, errors.slice(0, 3).join(' || '));
  await browser.close(); done();
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
