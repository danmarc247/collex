#!/usr/bin/env bash
# .agents/skills is the real folder (Codex and Antigravity read it).
# Claude Code reads .claude/skills, so point that at the same files.
# Usage: bash scripts/link-skills.sh          create a symlink
#        bash scripts/link-skills.sh --copy   copy instead (use if the link is not picked up)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .claude
if [ "${1:-}" = "--copy" ]; then
  rm -rf .claude/skills
  cp -R .agents/skills .claude/skills
  echo "Copied .agents/skills to .claude/skills (re-run after editing skills)"
else
  [ -e .claude/skills ] && [ ! -L .claude/skills ] && { echo ".claude/skills exists and is not a link; remove it first"; exit 1; }
  ln -sfn ../.agents/skills .claude/skills
  echo "Linked .claude/skills -> ../.agents/skills"
fi
