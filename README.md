# threejs-agent-kit

Template for personal browser 3D games on Three.js, built with coding agents (Claude Code, Codex, Antigravity).

## Start a new game

1. Create a repository from this template ("Use this template" on GitHub, or `gh repo create <name> --template <owner>/threejs-agent-kit --private`).
2. Fill in `GAME.md`, including the Quality bar.
3. Follow the first-time steps in `docs/agent-kit.md` (install the workflow tools, initialize Beads, generate the OpenSpec skills).
4. In cloud agent environments set `bash scripts/setup.sh` as the setup script.

## What is in here

- `AGENTS.md`: the rules every agent session loads. `CLAUDE.md` imports it for Claude Code.
- `.agents/skills/`: 23 skills with the detail, loaded on demand. `.claude/skills` is a link to the same folder.
- `GAME.md`: game brief and quality bar, owned by you.
- `openspec/config.yaml`: project constraints for OpenSpec artifacts.
- `scripts/`: environment setup, skills link, asset lint.
- `docs/agent-kit.md`: install steps, assessment tools, and the record of what was tested.

## Keeping games up to date

Repositories created from a template do not receive later changes. When this kit improves, copy the changed files under `.agents/skills/`, `scripts/` and `AGENTS.md` into the game repository, or ask an agent to do it.

Tested state: 18 Dec 2026. See `docs/agent-kit.md` for what was run and what was not.
