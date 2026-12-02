// Builds the GUARANTEED fallback voice engine into public/voice/ (committed, so the app stays self-contained and offline-capable).
// Voice-over is a mandatory feature: when the browser's Web Speech API is missing, has no voices, is blocked or fails, src/lib/voiceFallback.ts
// loads this bundle (eSpeak via meSpeak, GPL) and speaks the line anyway. Re-run with `npm run build:voice` after changing mespeak.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, writeFileSync, statSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('mespeak/package.json')); const out = 'public/voice'; mkdirSync(out, { recursive: true });
const entry = join(out, '.entry.tmp.js');
writeFileSync(entry, `import * as m from ${JSON.stringify(join(pkgDir, 'src/index.js'))}; globalThis.__ascensionMeSpeak = m.default ?? m;\n`);
// meSpeak registers a window 'unload' listener, which Chrome flags ("Permissions policy violation: unload is not allowed") and is removing.
// 'pagehide' does the same job (sets its `unloading` flag) without the violation. Patched at bundle time so the rebuild stays reproducible.
const noUnload = { name: 'no-unload', setup(b) { b.onLoad({ filter: /mespeak[\\/]src[\\/]index\.js$/ }, a => { const src = readFileSync(a.path, 'utf8'); const out = src.replace("addEventListener('unload', unloadHandler", "addEventListener('pagehide', unloadHandler"); if (out === src) throw new Error('meSpeak unload patch no longer matches: review scripts/build-voice-fallback.mjs'); return { contents: out, loader: 'js' }; }); } };
await build({ plugins: [noUnload], entryPoints: [entry], bundle: true, minify: true, format: 'iife', platform: 'browser', target: 'es2019', outfile: join(out, 'mespeak.js'), external: ['fs', 'path'], logLevel: 'error', legalComments: 'none' });
copyFileSync(join(pkgDir, 'src/mespeak_config.json'), join(out, 'mespeak_config.json'));
copyFileSync(join(pkgDir, 'voices/en/en-us.json'), join(out, 'en-us.json'));
writeFileSync(join(out, 'NOTICE.txt'), 'Fallback voice engine: meSpeak 2.0.2 / eSpeak (GNU GPL). Source: https://www.npmjs.com/package/mespeak and http://espeak.sourceforge.net/\nUsed only when the browser cannot speak a line itself, so that voice-over is never silent. Replaceable: see src/lib/voiceFallback.ts.\n');
import('node:fs').then(fs => fs.rmSync(entry, { force: true }));
for (const f of ['mespeak.js', 'mespeak_config.json', 'en-us.json']) console.log(f, (statSync(join(out, f)).size / 1024).toFixed(0) + ' KB');
