#!/usr/bin/env bash
# One locked bootstrap for local checkouts and hosted runners.
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>26||(major===26&&minor>=15)?0:1)' || {
  echo "Use Node 26.15 or newer" >&2
  exit 1
}
export NX_DAEMON=false NX_NO_CLOUD=true OPENSPEC_TELEMETRY=0 OPENSPEC_NO_UPDATE_CHECK=1 DO_NOT_TRACK=1 DISABLE_TELEMETRY=1
npm ci --no-fund --no-audit
if [[ ! -x node_modules/@beads/bd/bin/bd ]]; then
  env -u CI node node_modules/@beads/bd/scripts/postinstall.js
fi
node_modules/.bin/bd version
node scripts/telemetry-off.mjs
npm run tools:setup
if [[ ! -e .claude/skills ]]; then bash scripts/link-skills.sh; fi
# Clone the shared Dolt history once. Existing databases sync explicitly with bd dolt pull.
if [[ -z "${CI:-}" && -f .beads/metadata.json && ! -d .beads/embeddeddolt && ! -d .beads/dolt ]]; then
  node_modules/.bin/bd bootstrap --yes
fi
if [[ ! -x /usr/bin/google-chrome ]] && [[ ! -x '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' ]]; then
  node_modules/.bin/playwright install chromium
fi
npm run health
