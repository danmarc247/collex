---
name: beads-tasks
description: Use when picking the next piece of work, creating, claiming, updating or closing work items, recording follow-ups or bugs found on the way, saving durable project facts, or syncing the Beads (bd) task database.
---

# Tasks and project memory with Beads

Tool: `@beads/bd@1.5.1` (MIT), run as `npx bd`. Storage: an embedded Dolt database in `.beads/embeddeddolt/` (ignored by git), synced through the git remote. Everything below was run during testing unless marked.

The shared database migrated to schema v75 on 1 January 2027. Use the pinned CLI in older checkouts after updating the package and lockfile. Pull the published schema from the shared remote. Do not independently force the same migration in another clone.

## Session start

```bash
npx bd prime            # workflow context plus saved project memories
npx bd ready            # open work with no unfinished blockers
npx bd show <id>        # details and dependencies
npx bd update <id> --claim
```

`bd prime` prints generic rules. Where they differ from `AGENTS.md` (for example about markdown task lists, committing or pushing), `AGENTS.md` wins.

## Everyday commands

```bash
npx bd create --title="..." --description="why and what" --type=task|bug|feature --priority=2
npx bd create ... --parent=<id>          # child of an epic or task
npx bd dep add <issue> <depends-on>      # issue waits for depends-on
npx bd blocked                           # what is waiting and on what
npx bd list --status=open | in_progress
npx bd update <id> --append-notes "..."  # progress note for the next session
npx bd unclaim <id>                      # release work you cannot finish
npx bd close <id> --reason="..."
npx bd search <words>
```

- Priority is 0 to 4 (0 most urgent), not words.
- Add `--json` when a script reads the output.
- Never run `bd edit`: it opens an interactive editor and blocks the session.

## What goes into a bead

- One bead per OpenSpec change, with the change path in the description.
- Bugs and follow-ups discovered while working: create them at once, linked with `bd dep add` or `--parent`, instead of fixing unrelated things in the current change.
- Work to hand to another agent or a later session.
- Lines of a change's `tasks.md` become beads only through `npm run plan -- compile` (next section), never by hand.

## OpenSpec changes as beads (beads-plan)

Owner rule since 19 Dec 2026: Beads and OpenSpec are joined with beads-plan (github pstradowski/beads-plan), through the wrapper `scripts/plan-change.mjs`.

```bash
npm run plan -- install            # once per machine: builds beads-plan at a pinned commit into .tools/bin (needs Go)
npm run plan -- compile <change>   # after tasks.md is written: one epic, section epics, one bead per task
npm run plan -- sync               # make tasks.md ticks and bead states agree, both ways
npm run plan -- status             # per change: epic id, tasks done
```

- Compile each change once. The wrapper refuses a second compile and closes the beads of tasks that are already ticked. The epic is found by its metadata `change = <name>`.
- Work the leaf beads through `npx bd ready`. Finish a task by closing its bead or ticking `tasks.md`, then run `sync`; run it before every commit that touches a change.
- Each leaf carries a tier in its metadata: fast, standard, advanced. `.beads-plan.toml` maps them to Haiku, Sonnet and Opus; use that model for the subagent that takes the bead.
- A task in a section named Tests becomes a small epic with `execute`, `run-tests` and `correct` beads.
- Tested here: compile, sync and status with bd 1.4.0. `beads-plan view` printed an empty list with this bd version, so the wrapper does the sync itself. The `meow-openspec` gated formula was not tried.
- No Go on the machine (cloud sessions): tick `tasks.md` as before; the next session with Go runs `sync`.

## Project memory

```bash
npx bd remember "pure-rand v8 needs deep imports"     # durable fact about this project
npx bd memories <word>                                 # search
npx bd forget <key>
```

Use it for facts a future session would otherwise rediscover: a package quirk, a decision and its reason, a trap in the build. If the fact corrects a skill, fix the skill too. Memories are shown by `bd prime`.

## Session end

1. Close finished beads, add a note to unfinished ones, create beads for leftovers.
2. `npm run verify`.
3. Commit on `main`.
4. The lead session pushes `main` regularly once verified (`multi-agent` rule 5). `npx bd dolt push` only when the owner asks (see below).

## Sync

- The first `npx bd dolt push --yes` adopts the git `origin` as Dolt remote and writes `refs/dolt/data` plus a branch `__dolt_remote_info__` there. It also commits `.beads/config.yaml`.
- On a fresh local clone, `scripts/setup.sh` runs `npx bd bootstrap --yes` to clone the configured Dolt remote. Verify with `npx bd ready`.
- Before starting in a long-lived checkout: `npx bd dolt pull`.
- Two clones that both created beads merged cleanly on pull and push.
- Cloud sessions: `bd dolt push` writes `refs/dolt/data` and the branch `__dolt_remote_info__`. A session that may push only to its own branch does not run it without the owner's permission. Instead run `npx bd export --include-memories -o .beads/issues.jsonl`, commit that file in the bead and say so. Bootstrap leaves existing Dolt data untouched. Check export freshness before any explicit recovery import. Without `--include-memories` the file carries beads only.

## Several agents at once

- Claiming is atomic: when two agents claimed the same bead at the same moment, one succeeded and the other got "already claimed". Always claim before starting and stop if the claim fails.
- Eight `bd` processes writing to the same checkout in parallel all succeeded; the embedded database queues them. Parallel agents on one checkout are fine for normal use.
- Give each agent a name for the audit trail: `export BEADS_ACTOR=<agent-name>`.
- One bead per agent; all agents work on `main` (skill `multi-agent`). Agents do not edit each other's claimed beads.

## Setup facts

- `scripts/setup.sh` uses `bd bootstrap` for this repository. Without `--skip-agents`, `bd init` appends about 80 lines to `AGENTS.md` (pushing it past its size limit) and writes `.claude/settings.json`, `.codex/` and `.cursor/` files. Without `--skip-hooks` it installs five git hooks and sets `core.hooksPath`. Do not rerun `bd init` or `bd setup` with other flags.
- Usage metrics are switched off with `npx bd metrics off` in setup.
- `bd sql` does not work with the embedded database. To query it directly see the `dolt-data` skill.
- Committed: `.beads/config.yaml`, `.beads/metadata.json`, `.beads/.gitignore`, `.beads/README.md`. Never commit `.beads/embeddeddolt/`.
