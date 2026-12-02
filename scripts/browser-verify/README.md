# Browser verification scripts (manual, not part of `npm test`)

Playwright scripts that drive the real UI of a PRODUCTION build with a fresh browser profile each.

    npm install --no-save playwright @sparticuz/chromium   # once (launch.js uses Playwright's Chromium if present, else the bundled one)
    npm run build && npm start                              # in its own terminal; app at http://localhost:3000

Run ONE script per Node process, one at a time, against ONE server:

    sh scripts/browser-verify/run-phase1.sh        # data safety: runs scenarios AB C D E F, each in its own process
    node scripts/browser-verify/phase2.js          # quests + activities
    node scripts/browser-verify/phase3.js          # contribution graph + streaks
    node scripts/browser-verify/phase4.js          # achievements, attributes, nudges
    node scripts/browser-verify/phase5.js          # visuals: nav, level-up dialog a11y, rank frame, reduced motion (CSS and Motion), mobile
    node scripts/browser-verify/phase6.js          # quotes, analytics + charts, settings, inbox, CSV/JSON exports

Env: `URL` (default http://localhost:3000), `OUT` = screenshot folder (default ./browser-verify-out).
Each script prints PASS/FAIL per check; read the last "N/N checks passed" line (non-zero exit when any check fails).
Gotchas: after `npm run build`, kill the old server first (`kill $(pgrep -f next-server)`), otherwise it keeps serving the previous build.
Later scripts (run the same way): `phase9-foundations.js` (audio/click/caption), `phase10-quests.js` (quests + timer), `phase11-voice.js` (VOICE-OVER IS MANDATORY: real fallback audio path, mute/master cannot silence it).
The old single-page scripts `dashboard.js` / `timer.js` were removed in Phase 5; their flows are covered by phase1-4.

Checkpoint 19: set `REDUCED_MOTION=1` on small/1-vCPU machines (launch.js applies prefers-reduced-motion to every context) to avoid page-load stalls. Do not use it for `phase5.js`; phase7 R17 and phase9 B2/B8 assert animated effects, so run those WITHOUT it on a multi-core machine. The to-do page is now "Missions" (`nav('Missions')`, `Mission title`, `Add mission`).

## Phase 8 (themes, shortcuts, dashboard extras and PWA)
On a machine with the Playwright package and system Chromium installed, run one suite at a time after a fresh production build/server:

    AUTO_ONBOARD=1 REDUCED_MOTION=1 CHROMIUM_PATH=/usr/bin/chromium node scripts/browser-verify/phase8-theme-shortcuts.js
    REDUCED_MOTION=1 CHROMIUM_PATH=/usr/bin/chromium node scripts/browser-verify/phase8-dashboard-pwa.js

The theme/shortcut suite checks theme CSS-token persistence, modal semantics/inert background/focus trap and restoration, Q/M/Space actions (including pausing/resuming the same session), 360 px fit and browser errors. The dashboard/PWA suite checks weekly derived metrics, at-risk streak, voiced-and-captioned companion message, real daily-goal crossing, empty state, manifest/service-worker scope, dynamic-route cache exclusion and offline fallback. The intentionally offline navigation may produce a disconnected lazy-route request; that expected network failure is distinguished from unexpected console errors. Neither browser suite claims real-device, screen-reader or human listening acceptance.
