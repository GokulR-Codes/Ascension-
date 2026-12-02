npm install
npm run dev     # http://localhost:3000
npm test
npx tsc --noEmit
npm run build
npm start       # production server; browser checks: see scripts/browser-verify/README.md
# Node 20+ ; no env vars, no backend. Fonts are bundled (no network needed at runtime).

## Fallback voice assets (voice-over is mandatory)
`public/voice/` holds the bundled offline fallback voice (committed). Regenerate it with `npm run build:voice` (needs the `mespeak` + `esbuild` dev dependencies from `npm ci`). Policy: `docs/VOICE_POLICY.md`.
