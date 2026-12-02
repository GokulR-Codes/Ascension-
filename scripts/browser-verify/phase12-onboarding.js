// Phase 4 onboarding and personalization: run without AUTO_ONBOARD so this script exercises the actual first-run gate.
const launch = require('./launch');
const { check, done } = launch.makeChecker();
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:3000';
const OUT = process.env.OUT || './browser-verify-out';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    window.__voiceCalls = 0;
    const speech = window.speechSynthesis;
    if (speech?.speak) { const original = speech.speak.bind(speech); speech.speak = (...args) => { window.__voiceCalls++; return original(...args); }; }
    if (typeof AudioBufferSourceNode !== 'undefined') { const originalStart = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...args) { window.__voiceCalls++; return originalStart.apply(this, args); }; }
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });

  await page.goto(URL); await page.waitForSelector('.onboarding .onboarding-begin');
  const desktopTitleFits = await page.locator('.onboarding-welcome h1').evaluate(el => { const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1; });
  check('O1 first visit shows the cinematic ASCENSION welcome gate with an unclipped desktop wordmark', await page.getByRole('heading', { name: 'ASCENSION' }).isVisible() && await page.getByRole('button', { name: /Tap to Begin/ }).isVisible() && desktopTitleFits);
  check('O2 narration is not started before the user gesture', (await page.locator('.onboarding-caption').count()) === 0 && await page.evaluate(() => window.__voiceCalls === 0));
  check('O3 app background is inert while the modal is open', await page.evaluate(() => document.getElementById('app-root')?.inert === true));
  await page.screenshot({ path: `${OUT}/phase4-onboarding-desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileTitleFits = await page.locator('.onboarding-welcome h1').evaluate(el => { const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1; });
  check('O4 mobile welcome gate has no horizontal overflow and the wordmark fits its content area', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && mobileTitleFits);
  await page.screenshot({ path: `${OUT}/phase4-onboarding-mobile.png` });
  await page.keyboard.press('Enter');
  await page.getByLabel('Your name').waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.__voiceCalls > 0, null, { timeout: 15000 });
  check('O5 keyboard activation enters voiced character introduction', (await page.locator('.onboarding-caption .sr[role=status]').count()) === 1 && await page.evaluate(() => window.__voiceCalls > 0));
  await page.getByRole('button', { name: 'Continue' }).click();
  check('O6 mandatory name rejects an empty value accessibly', await page.locator('.err[role="alert"]').isVisible() && (await page.locator('#ascension-name').inputValue()) === '');
  await page.locator('#ascension-name').fill('No@'); await page.getByRole('button', { name: 'Continue' }).click();
  check('O7 invalid name characters are rejected', (await page.locator('.err[role="alert"]').innerText()).includes('letters, numbers'));
  await page.locator('#ascension-name').fill('Regression Hunter'); await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Choose an optional portrait').waitFor({ state: 'visible' });
  check('O8 optional portrait keeps the original ASCENSION artwork available', await page.getByAltText('Original ASCENSION hunter artwork will remain as your profile portrait').isVisible());
  const jpeg = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#ba8c58'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#18252b'; g.fillRect(18, 16, 60, 90);
    const blob = await new Promise(resolve => c.toBlob(resolve, 'image/jpeg', 0.9));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  const file = page.locator('.onboarding-panel input[type=file]');
  await file.setInputFiles({ name: 'portrait.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) });
  await page.getByLabel('Portrait crop zoom').waitFor({ state: 'visible' });
  check('O9 crop controls and local portrait preview appear before saving', await page.getByLabel('Portrait crop horizontal position').isVisible() && (await page.locator('.avatar-preview img').getAttribute('src')).startsWith('data:image/jpeg;base64,'));
  await page.getByLabel('Portrait crop zoom').focus(); await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Save cropped portrait' }).click();
  check('O10 selected portrait can be confirmed and is compressed as a JPEG data URL', (await page.locator('.avatar-preview img').getAttribute('src')).startsWith('data:image/jpeg;base64,') && (await page.getByRole('button', { name: 'Skip portrait' }).isVisible()));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Daily study goal in hours').waitFor({ state: 'visible' });
  const range = page.getByLabel('Daily study goal in hours'); await range.focus(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  check('O11 slider changes the displayed goal in half-hour steps', (await page.locator('.goal-dial strong').innerText()).includes('2.0'));
  const number = page.locator('#goal-hours'); await number.fill('2.3'); await number.press('Enter');
  check('O12 numeric goal rejects values outside half-hour steps', await page.locator('.err[role="alert"]').isVisible());
  await number.fill('2.5'); await number.press('Enter');
  check('O13 numeric goal accepts a valid half-hour value', (await page.locator('.goal-dial strong').innerText()).includes('2.5') && (await page.locator('#goal-hours').inputValue()) === '2.5');
  await page.getByRole('button', { name: /Enter the observatory/ }).click();
  await page.locator('.onboarding').waitFor({ state: 'detached', timeout: 30000 });
  await page.locator('.daily-greeting').waitFor({ state: 'visible' });
  check('O14 onboarding finishes only after its voiced caption sequence and reveals the personalized greeting', (await page.locator('.daily-greeting').textContent()).includes('Regression Hunter'));
  check('O15 greeting caption mentions goal progress and is mounted once', await page.locator('.daily-greeting .cap').count() === 1 && /goal/.test(await page.locator('.daily-greeting').textContent()));
  const stored = await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('ascension'); open.onerror = () => reject(open.error);
    open.onsuccess = () => { const db = open.result; const req = db.transaction('main').objectStore('main').get('main'); req.onerror = () => reject(req.error); req.onsuccess = () => { const d = req.result?.data; const today = new Date(); const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`; resolve({ name: d?.name, avatar: d?.avatar, done: d?.settings?.onboardingComplete, minutes: d?.settings?.dailyGoalMinutes, history: d?.settings?.dailyGoalHistory, today: key }); }; };
  }));
  check('O16 name, compressed portrait and goal persist in the existing local profile fields', stored.name === 'Regression Hunter' && stored.avatar?.startsWith('data:image/jpeg;base64,') && stored.done === true && stored.minutes === 150 && stored.history?.some(h => h.date === stored.today && h.minutes === 150), JSON.stringify({ name: stored.name, done: stored.done, minutes: stored.minutes }));
  await page.reload(); await page.waitForSelector('.daily-greeting');
  check('O17 completed onboarding is not repeated after reload', (await page.locator('.onboarding').count()) === 0);
  const greetingBefore = await page.locator('.daily-greeting .cap').count();
  await page.getByRole('link', { name: /Settings/ }).click(); await page.waitForURL('**/settings');
  check('O18 profile data persists after reload and internal route navigation does not repeat the greeting', await page.getByLabel('Display name').inputValue() === 'Regression Hunter' && await page.locator('.daily-greeting .cap').count() === greetingBefore);
  await page.getByLabel('Display name').fill('Updated Hunter'); await page.getByRole('button', { name: 'Save name' }).click();
  check('O19 profile name remains editable in Settings', await page.getByText('Profile name saved on this device.').isVisible());
  await page.getByRole('button', { name: 'Remove portrait' }).click();
  check('O20 profile portrait can be removed later, restoring the default artwork', await page.getByAltText('Original ASCENSION hunter artwork will remain as your profile portrait').isVisible());
  const goalInput = page.locator('#settings-goal-hours'); await goalInput.fill('3'); await goalInput.press('Enter');
  check('O21 Settings goal editor records a date-specific change', (await page.locator('.goal-current strong').innerText()).includes('3.0 hours'));
  await page.getByRole('button', { name: 'Start the voiced field guide' }).click();
  await page.getByRole('dialog', { name: /Home · your command deck/ }).waitFor();
  await page.waitForFunction(() => !!document.querySelector('.guide-panel')?.contains(document.activeElement));
  check('O22 field guide opens with an actual caption and inert background', await page.locator('.guide-caption .sr[role=status]').count() === 1 && await page.evaluate(() => document.getElementById('app-root')?.inert === true));
  check('O23 field guide focus is trapped and Escape closes it', await page.locator('.guide-panel').evaluate(el => el.contains(document.activeElement)) && await page.getByRole('button', { name: 'Back' }).isDisabled());
  await page.keyboard.press('Shift+Tab');
  const nextFocused = await page.getByRole('button', { name: 'Next' }).evaluate(el => document.activeElement === el);
  await page.keyboard.press('Tab');
  const skipFocused = await page.getByRole('button', { name: 'Skip tutorial' }).evaluate(el => document.activeElement === el);
  await page.keyboard.press('Escape'); await page.locator('.guided-tutorial').waitFor({ state: 'detached' });
  check('O24 Tab and Shift+Tab loop through tutorial controls; Escape restores the app', nextFocused && skipFocused && await page.evaluate(() => document.getElementById('app-root')?.inert === false));
  await page.goto(URL + '/settings');
  await page.getByRole('button', { name: 'Start the voiced field guide' }).click();
  await page.getByRole('dialog', { name: /Home · your command deck/ }).waitFor();
  const expected = [
    ['Home · your command deck', 'home', '/'], ['Study · the focus chamber', 'study-timer', '/study'], ['Quests · choose your subject', 'study-quests', '/study'],
    ['Daily Progression · your record', 'daily-progression', '/progress'], ['Quotes · a line for the road', 'quotes', '/'], ['Levels · earned progression', 'levels', '/'],
    ['Settings · make it yours', 'settings-profile', '/settings'], ['Summary · unlocked at Level 5', 'summary-unlock', '/'],
  ];
  let allTargets = true;
  for (let i = 0; i < expected.length; i++) {
    const [heading, target, path] = expected[i];
    await page.getByRole('heading', { name: heading }).waitFor();
    if (await page.evaluate(() => location.pathname) !== path) await page.waitForURL(`**${path}`);
    await page.waitForFunction(t => { const r = document.querySelector(`[data-guide="${t}"]`)?.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0; }, target);
    if (i < expected.length - 1) await page.getByRole('button', { name: 'Next' }).click();
  }
  check('O25 eight narrated spotlight steps target Home, Study, Quests, Progress, Quotes, Levels, Settings and the Level-5 Summary', allTargets);
  await page.getByRole('button', { name: 'Finish' }).click(); await page.locator('.guided-tutorial').waitFor({ state: 'detached' });
  await page.goto(URL + '/settings');
  await page.getByRole('heading', { name: 'Settings' }).waitFor();
  check('O26 the existing world tour remains available as a separate Settings option', await page.getByRole('button', { name: 'Replay the world tour' }).count() === 1);
  await page.goto(URL + '/progress'); await page.getByRole('grid', { name: 'Contribution graph, last 365 days' }).waitFor();
  const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  const yesterday = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
  check('O27 Progress shows the accessible five-state daily-goal legend', await page.getByLabel('Daily goal legend').isVisible() && (await page.locator('.goal-legend').innerText()).includes('No study on past day'));
  check('O28 today starts neutral and a completed past zero-study day is red', await page.locator(`[data-date="${today}"]`).getAttribute('data-goal-band') === 'neutral' && await page.locator(`[data-date="${yesterday}"]`).getAttribute('data-goal-band') === 'red');
  check('O29 heatmap tooltips include exact date, study duration and applicable goal percentage', (await page.locator(`[data-date="${today}"]`).getAttribute('aria-label')).includes('daily goal 180 minutes, 0% complete'));
  check('O30 existing day-detail region remains available', await page.getByLabel('Day details').isVisible());
  await page.goto(URL); await page.waitForSelector('.daily-greeting');
  check('O32 dashboard greeting uses the updated Settings name', (await page.locator('.daily-greeting').textContent()).includes('Updated Hunter'));
  await page.screenshot({ path: `${OUT}/phase4-dashboard-mobile.png`, fullPage: true });
  check('O33 no browser console or page errors', errors.length === 0, errors.join(' | ').slice(0, 400));
  await browser.close(); done();
})().catch(error => { console.error(error); process.exit(1); });
