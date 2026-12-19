---
name: audit-engineering
description: Read-only audit of OpenSpec, Beads, Superpowers, Worktrunk, architecture boundaries, skills, hooks, and acceptance evidence without mutating project state
---

# Audit Engineering (`audit-engineering`)

Inspects the health and consistency of the integrated agentic engineering environment without modifying project state.

## Activation & Inputs

- **Activate on:** `Audit`, `Diagnose`, `Status` (environment health), or periodic compliance checks.
- **Default mode:** Strictly **read-only**. Never mutate databases, files, or branches during an audit.

## Checklist

1. Run `npm run --silent health -- --json` and `npm run agent -- claims`. Separate required failures, optional warnings and deliberately excluded tools. Check native Beads directly. Viewer integration is retired.
2. **Beads health:** Run `bd doctor --check=artifacts --check=conventions --check=pollution` (embedded mode) and `bd ready --json`.
3. **OpenSpec health:** Run `openspec validate --all` and verify `openspec/config.yaml` schema.
4. **Architecture compliance:** Run `npm run architecture:check`.
5. **Skill & instruction hygiene:** Verify `AGENTS.md < 12,000` chars, `CLAUDE.md` imports `@AGENTS.md`, `.claude/skills` symlinks to `../.agents/skills`, and zero duplicate `SKILL.md` registrations.
6. **Worktrees & traceability:** Check `git worktree list` for orphaned worktrees and run `node scripts/spec-trace-check.ts --all` for any `verification.md` files.
7. Produce a concise table of `Pass` / `Warn` / `Fail` findings with exact remediation commands.
