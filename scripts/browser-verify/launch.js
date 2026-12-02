// Shared browser launcher. Uses Playwright's own Chromium when installed, otherwise the npm-bundled one
// (`npm install --no-save playwright @sparticuz/chromium`), which works where the Playwright CDN is blocked.
const { chromium } = require('playwright');
// AUTO_ONBOARD=1 completes the first-run flow for legacy regression scripts; leave unset to test onboarding itself.
// REDUCED_MOTION=1 runs the whole script with prefers-reduced-motion: reduce. Use it on small/CPU-starved machines (e.g. a 1-vCPU sandbox):
// software-rendering the app's continuous ambient animations can starve the browser process so page loads stall for a minute or more.
// Do NOT use it for phase5.js, which tests the animated state and the reduced-motion state itself.
function withEnv(browser) {
  if (process.env.REDUCED_MOTION === '1') {
    const nc = browser.newContext.bind(browser);
    browser.newContext = (opts = {}) => nc({ reducedMotion: 'reduce', ...opts });
  }
  if (process.env.AUTO_ONBOARD !== '1') return browser;
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const context = await newContext(...args); let onboardingChecked = false;
    const newPage = context.newPage.bind(context);
    context.newPage = async (...pageArgs) => {
      const page = await newPage(...pageArgs); const goto = page.goto.bind(page);
      page.goto = async (...gotoArgs) => {
        const response = await goto(...gotoArgs);
        if (!onboardingChecked) {
          onboardingChecked = true;
          try {
            await page.waitForFunction(() => {
              const intro = document.querySelector('.onboarding-begin'); const root = document.getElementById('app-root');
              return !!intro || !!(root && !root.inert) || !!document.querySelector('[aria-label="Data recovery"]');
            }, null, { timeout: 15000 });
            if (!await page.locator('.onboarding-begin').isVisible().catch(() => false)) return response;
            await page.getByRole('button', { name: /Tap to Begin/ }).click();
            await page.getByLabel('Your name').fill('Regression Tester');
            await page.getByRole('button', { name: 'Continue' }).click();
            await page.getByRole('button', { name: 'Skip portrait' }).click();
            await page.getByRole('button', { name: /Enter the observatory/ }).click();
            await page.locator('.onboarding').waitFor({ state: 'detached', timeout: 30000 });
            await page.evaluate(() => { window.__played = []; window.__gains = []; });
          } catch (error) {
            if (await page.locator('.onboarding').count()) throw error;
          }
        }
        return response;
      };
      return page;
    };
    return context;
  };
  return browser;
}
module.exports = async function launch() {
  if (process.env.CHROMIUM_PATH) return withEnv(await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] }));
  try { return withEnv(await chromium.launch()); } catch (e) { /* fall through */ }
  const sp = require('@sparticuz/chromium').default || require('@sparticuz/chromium');
  return withEnv(await chromium.launch({ executablePath: await sp.executablePath(), args: sp.args }));
};
module.exports.makeChecker = function () {
  const results = [];
  const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`); };
  const done = () => { const p = results.filter(r => r.ok).length; console.log(`\n${p}/${results.length} checks passed`); if (p !== results.length) process.exitCode = 1; };
  return { check, done };
};
