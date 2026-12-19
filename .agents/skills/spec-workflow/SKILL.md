---
name: spec-workflow
description: Use when starting a feature or behaviour change, writing or reviewing an OpenSpec change (proposal, spec deltas, design, tasks), or deciding whether a piece of work needs a spec at all.
---

# Spec-driven work with OpenSpec

Tool: `@fission-ai/openspec@2.4.1` (MIT), run as `npx openspec`. Tested here: init, new change, status, instructions, validate, archive.

The generated `openspec-*` skills carry the step-by-step procedures. This skill says how they fit this project.

## What needs a change

| Work | OpenSpec change? |
|---|---|
| New mechanic, system, level rule, UI flow, save format | yes |
| Behaviour the player can notice changes | yes |
| New package or new asset source | yes (short) |
| Bug fix that restores specified behaviour | no; add a regression test |
| Refactor, tuning numbers, docs, tooling | no |

## Layout

```
openspec/
  config.yaml                       project context and rules for generated artifacts
  specs/<capability>/spec.md        current truth, one folder per capability
  changes/<change-name>/
    proposal.md                     why, what changes, capabilities touched, impact
    specs/<capability>/spec.md      deltas: ## ADDED | MODIFIED | REMOVED | RENAMED Requirements
    design.md                       how, decisions, trade-offs
    tasks.md                        numbered checklist
  changes/archive/<date>-<name>/    finished changes
```

Capabilities are durable behaviours of the game, named in kebab-case: `player-movement`, `combat`, `save-game`, `level-generation`, `hud`, `audio`.

## Commands

```bash
npx openspec new change <name>               # scaffold a change
npx openspec status --change <name>          # which artifacts are missing or blocked
npx openspec instructions <artifact> --change <name>   # how to write proposal | specs | design | tasks
npx openspec validate <name>                 # must pass before the commit
npx openspec validate --all                  # part of npm run verify
npx openspec list                            # open changes;  --specs lists capabilities
npx openspec show <name>                     # print a change or spec
```

Artifact order is fixed: proposal, then specs and design, then tasks.

## Spec format that validates

```markdown
## ADDED Requirements

### Requirement: Jump
The player SHALL leave the ground when the jump action fires while grounded.

#### Scenario: Jump from ground
- **WHEN** the player is grounded and the jump action fires
- **THEN** vertical velocity becomes positive within one step

#### Scenario: No double jump
- **WHEN** the player is airborne and the jump action fires
- **THEN** vertical velocity is unchanged
```

- A change needs at least one delta, and every requirement needs at least one `#### Scenario:` block, or validation fails.
- Write scenarios in terms the test hooks can check: actions in, `snapshot()` values out, counted in steps, not seconds.
- State budgets as requirements where they matter ("a level SHALL stay under 300 draw calls").

## From spec to tests and tasks

- Each scenario becomes at least one test, named after it. Sim scenarios are unit tests in Node; anything needing the browser is a browser or e2e test (skill `test-strategy`).
- `tasks.md` lists the steps of this one change and is ticked while building. Once written, compile it into beads with `npm run plan -- compile <change>` and keep both in step with `npm run plan -- sync` (skill `beads-tasks`).
- One bead tracks the whole change: `npx bd create --title="<change-name>" --type=feature --description="openspec/changes/<change-name>"`. Do not copy every task line into Beads. Create extra beads only for work that outlives the change: follow-ups, bugs found on the way, or parts handed to another agent.

## Finishing

After the work is committed and verified, archive with the `openspec-archive-change` skill. It moves the folder to `changes/archive/` and merges the deltas into `openspec/specs/`. The CLI's own `npx openspec archive <name> -y` does the same merge and was tested, but the tool recommends the skill when an agent does the work. Then close the bead.

## Project rules

- `openspec/config.yaml` carries this project's constraints so generated artifacts respect them. Keep it in step with `AGENTS.md` when rules change.
- A design may not contradict `AGENTS.md`. If a change needs to break a rule, the proposal says so in its first lines and waits for the owner.
- Proposals stay under one screen. State what is out of scope.
- Do not run `npx openspec feedback` (it submits text to the tool's maintainers) or `npx openspec install`.
- Usage statistics are switched off by `npx openspec config set telemetry.enabled false` in `scripts/setup.sh`.
- `openspec init` and `openspec update` may only be run with `--scope project`, so skills land in this repository and not in the home folder.
