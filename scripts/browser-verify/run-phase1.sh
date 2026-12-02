#!/bin/sh
# Runs every Phase 1 scenario in its own process. App must be running at $URL (default http://localhost:3000).
cd "$(dirname "$0")/../.." || exit 1
for s in AB C D E F; do echo "=== scenario $s"; SCEN=$s node scripts/browser-verify/phase1.js 2>&1 | grep -E "^(PASS|FAIL)|checks passed|Error|error:" ; done
