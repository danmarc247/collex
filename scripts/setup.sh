#!/usr/bin/env bash
# Environment setup for cloud agent sessions and local machines.
# Run in the network-enabled setup phase. The agent phase may have no internet.
# First-time setup of a new repository is described in docs/agent-kit.md.
set -euo pipefail

node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=20)?0:1)' \
  || { echo "Node 22.20 or newer required"; exit 1; }

bash scripts/link-skills.sh

# Do not pass --ignore-scripts: @beads/bd fetches its binary in a postinstall step.
npm ci

# Switch off usage statistics of the workflow tools on this machine.
npx openspec config set telemetry.enabled false >/dev/null 2>&1 || true
npx bd metrics off >/dev/null 2>&1 || true

# Beads: restore the task database in a fresh clone. Safe to repeat.
if [ -f .beads/metadata.json ]; then
  npx bd init --quiet --non-interactive --skip-agents --skip-hooks --init-if-missing \
    || echo "bd init failed; task database not restored"
else
  echo "Beads not initialized in this repository yet (see docs/agent-kit.md)"
fi
# Beads exported into the repository (used while the Dolt remote cannot be pushed). Upsert, safe to repeat.
if [ -f .beads/metadata.json ] && [ -f .beads/issues.jsonl ]; then
  npx bd import .beads/issues.jsonl >/dev/null 2>&1 || echo "bd import failed; beads from .beads/issues.jsonl not loaded"
fi

# OpenSpec: regenerate its skills if they were not committed.
if [ -f openspec/config.yaml ] && [ ! -f .agents/skills/openspec-propose/SKILL.md ]; then
  npx openspec init --scope project --tools claude,codex,antigravity --no-animation \
    || echo "openspec init failed; openspec-* skills missing"
fi

# Browser for Playwright and Vitest browser mode: system Chrome if present, else Chromium.
command -v google-chrome >/dev/null 2>&1 || npx playwright install --with-deps chromium

# Asset hosts (allow them in the environment's network settings):
#   github.com  api.polyhaven.com  dl.polyhaven.org  ambientcg.com
# Optimized assets are committed, so a failed fetch does not block building.
npm run assets:fetch --if-present || echo "assets:fetch skipped or failed; using committed assets"
npm run assets:build --if-present || echo "assets:build skipped or failed; using committed assets"
