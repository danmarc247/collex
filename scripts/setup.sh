#!/usr/bin/env bash
# One locked bootstrap for local checkouts and hosted runners.
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit((major===22&&minor>=20)||major===24||major>=26?0:1)' || {
  echo "Use Node 22.20+, 24 or 26+" >&2
  exit 1
}
export NX_DAEMON=false NX_NO_CLOUD=true OPENSPEC_TELEMETRY=0 OPENSPEC_NO_UPDATE_CHECK=1
npm ci --no-fund --no-audit
if [[ ! -x node_modules/@beads/bd/bin/bd ]]; then
  env -u CI node node_modules/@beads/bd/scripts/postinstall.js
fi
node_modules/.bin/bd version
npm run tools:setup
if [[ ! -e .claude/skills ]]; then bash scripts/link-skills.sh; fi
# Never merge a stale JSONL export into an existing Dolt database.
if [[ -z "${CI:-}" && -f .beads/metadata.json && ! -d .beads/embeddeddolt && ! -d .beads/dolt ]]; then
  node_modules/.bin/bd init --quiet --non-interactive --skip-agents --skip-hooks --init-if-missing
fi
if [[ ! -x /usr/bin/google-chrome ]] && [[ ! -x '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' ]]; then
  node_modules/.bin/playwright install chromium
fi
npm run health
