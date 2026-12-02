const launch = require('./launch');
const BASE_URL = process.env.URL || 'http://localhost:3000';
const OUT = require('path').join(__dirname, '../../docs/screenshots');
let pass = 0, fail = 0;
const check = (n, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${extra ? '  -> ' + extra : ''}`); };
const localKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dayOffset = (n) => { const d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+n); return localKey(d); };
const activity = (id, kind, value, date) => ({ id, kind, title: id, value, date, createdAt: new Date().toISOString(), xp: 0, notes: '' });
const profile = (activities, goal=30) => ({ schemaVersion: 2, name: 'Phase Eight Tester', avatar: null,
  state: { quests: [], xpLog: [], completions: [] }, timer: { categories: [], sessions: [], active: null }, activities,
  achievements: [], notices: [], settings: { dailyGoalMinutes: goal, dailyGoalHistory: [], onboardingComplete: true, tourDone: true },
  meta: { createdAt: new Date().toISOString(), lastBackupAt: null, lastBackupChecksum: null, migratedFrom: null } });
const SEED = seed => localStorage.setItem('ascension:v1', JSON.stringify(seed));
const REMOVE_SYNTH = () => {
  window.__played = []; window.__gains = [];
  const AC = window.AudioContext || window.webkitAudioContext;
  const cg = AC.prototype.createGain; AC.prototype.createGain = function(){ const g=cg.call(this); window.__gains.push(g); return g; };
  const st = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...a){ const b=this.buffer; let peak=0; if(b){const d=b.getChannelData(0);for(let i=0;i<d.length;i+=4)peak=Math.max(peak,Math.abs(d[i]));} const g=window.__gains[window.__gains.length-1]; window.__played.push({seconds:b?b.duration:0,peak,gain:g?g.gain.value:null}); return st.apply(this,a); };
  Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); delete window.SpeechSynthesisUtterance;
};
(async () => {
  const browser = await launch(); const errors = [], bad = [], offlineExpected = [];
  const isExpectedOffline = text => /net::ERR_INTERNET_DISCONNECTED/.test(text);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(SEED, profile([
    ...Array.from({length:6}, (_,i) => activity(`study-${i}`, 'offline-study', 5 + i, dayOffset(i-6))),
    ...Array.from({length:6}, (_,i) => activity(`streak-${i}`, 'problems', 1, dayOffset(i-6))),
  ]));
  await ctx.addInitScript(REMOVE_SYNTH);
  const page = await ctx.newPage(); page.on('pageerror', e=>errors.push(String(e))); page.on('console',m=>{if(m.type()==='error')errors.push(`${m.text()} @ ${m.location().url}`)}); page.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`)}); page.on('requestfailed',r=>bad.push(`failed ${r.url()} ${r.failure()?.errorText}`));
  await page.goto(`${BASE_URL}/`); await page.getByRole('heading', { name: 'Your last 7 days' }).waitFor();
  check('D1 weekly recap shows seven accessible daily bars', await page.locator('.weekly-chart[role="img"]').count() === 1 && await page.locator('.weekly-day').count() === 7);
  check('D2 at-risk streak reminder appears for a consecutive active run ending yesterday', await page.getByRole('region', { name: 'Streak at risk reminder' }).getByText(/streak is still alive/).isVisible());
  check('D3 character mood derives its at-risk state', await page.locator('.character-mood').getByText(/HOLDING THE LINE/).isVisible());
  await page.locator('body').click({ position: { x: 4, y: 4 } }); await page.waitForTimeout(50); await page.evaluate(() => { window.__played = []; window.__gains = []; });
  await page.getByRole('button', { name: 'Hear companion' }).click();
  await page.waitForFunction(() => window.__played?.length > 0 && !!document.querySelector('.mood-caption [role="status"]'), null, { timeout: 15000 });
  const capCounts = { cap: await page.locator('.mood-caption.cap').count(), status: await page.locator('.mood-caption [role="status"]').count(), aria: await page.locator('.mood-caption').getAttribute('aria-label') }; const audioOK = await page.evaluate(() => window.__played[0].seconds > 1 && window.__played[0].peak > 0.1 && window.__played[0].gain >= 0.35); check('D4 mood action reaches the bundled voice engine with synchronized caption', capCounts.cap === 1 && capCounts.status === 1 && audioOK, JSON.stringify({capCounts,audioOK,played:await page.evaluate(() => window.__played[0])}));
  await page.screenshot({ path: `${OUT}/phase8-dashboard-desktop.png`, fullPage: true });
  await page.setViewportSize({ width: 360, height: 800 }); await page.waitForTimeout(120);
  check('D5 dashboard, recap and streak reminder fit a 360 px viewport', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await page.evaluate(() => `${document.documentElement.scrollWidth}px/${innerWidth}px`));
  await page.screenshot({ path: `${OUT}/phase8-dashboard-mobile.png`, fullPage: true });
  await ctx.close();

  // Daily goal crossing from 25 to 30 minutes; the existing activity UI drives the real data flow.
  const goalCtx = await browser.newContext(); await goalCtx.addInitScript(SEED, profile([activity('today-25','offline-study',25,dayOffset(0))],30));
  const gp = await goalCtx.newPage(); gp.on('pageerror',e=>errors.push(String(e))); gp.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await gp.goto(`${BASE_URL}/activity`); await gp.getByLabel('Amount').waitFor(); await gp.getByLabel('Amount').fill('5'); await gp.getByRole('button',{name:'Log activity'}).click();
  await gp.getByText(/Daily goal reached — 30 minutes/).waitFor({timeout:7000});
  check('D6 the real below-to-reached daily study goal crossing produces one celebration', await gp.locator('.toast').filter({hasText:'Daily goal reached'}).count() === 1);
  await gp.waitForTimeout(1200); check('D7 goal celebration does not repeat on subsequent timer ticks', await gp.locator('.toast').filter({hasText:'Daily goal reached'}).count() === 1);
  await goalCtx.close();

  // Manifest and service-worker offline fallback.
  const pwaCtx = await browser.newContext(); await pwaCtx.addInitScript(SEED, profile([])); const pp = await pwaCtx.newPage();
  pp.on('pageerror',e=>errors.push(String(e))); pp.on('console',m=>{if(m.type()==='error'){const text=`${m.text()} @ ${m.location().url}`;(isExpectedOffline(text)?offlineExpected:errors).push(text)}}); pp.on('response',r=>{if(r.status()>=400)bad.push(`${r.status()} ${r.url()}`)});
  await pp.goto(`${BASE_URL}/`); await pp.evaluate(async()=>{await navigator.serviceWorker.ready}); await pp.waitForFunction(() => !!navigator.serviceWorker.controller, { timeout: 10000 });
  const manifest = await pp.evaluate(async()=>{const href=document.querySelector('link[rel="manifest"]')?.getAttribute('href');const r=await fetch(href||'/manifest.webmanifest');return {href,status:r.status,body:await r.json()}});
  check('P1 manifest is linked and install metadata is correct', manifest.href === '/manifest.webmanifest' && manifest.status === 200 && manifest.body.display === 'standalone' && manifest.body.start_url === '/');
  check('P2 a same-origin service worker is activated for the app scope', await pp.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/');return !!r?.active && r.scope === location.origin + '/';}));
  const cacheAudit = await pp.evaluate(async()=>{const names=(await caches.keys()).filter(n=>n.startsWith('ascension-pwa-'));const keys=(await Promise.all(names.map(async n=>(await caches.open(n)).keys()))).flat().map(r=>new URL(r.url).pathname);return {keys,hasDynamic:keys.some(k=>['/','/study','/settings','/quotes','/quests','/progress','/activity'].includes(k)),hasOffline:keys.includes('/offline.html')};});
  check('P3 PWA cache excludes dynamic pages and user-data routes', !cacheAudit.hasDynamic && cacheAudit.hasOffline, JSON.stringify(cacheAudit));
  await pwaCtx.setOffline(true); await pp.goto(`${BASE_URL}/quotes`,{waitUntil:'domcontentloaded'});
  check('P4 offline navigation uses the local offline fallback and privacy reassurance', await pp.getByRole('heading',{name:'You’re offline'}).isVisible() && await pp.getByText('Your locally saved data remains on this device.').isVisible());
  check('P5 offline retry is keyboard-accessible and points back to the app', await pp.getByRole('link',{name:'Retry loading ASCENSION'}).getAttribute('href') === '/');
  await pwaCtx.close();
  const emptyCtx = await browser.newContext(); await emptyCtx.addInitScript(SEED, profile([])); const ep = await emptyCtx.newPage();
  await ep.goto(`${BASE_URL}/`); await ep.locator('.archive-empty').first().waitFor();
  check('D8 illustrated Dashboard empty state offers a working first-focus action', await ep.locator('.archive-empty').first().getByRole('link',{name:/Start your first focus/}).getAttribute('href') === '/study#start');
  await emptyCtx.close();
  check('D9/P6 no unexpected browser errors, failed requests, or 404 resources (offline-only disconnected request is expected)', errors.length===0 && bad.length===0 && offlineExpected.every(isExpectedOffline), JSON.stringify({errors,bad,offlineExpected}));
  await browser.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
