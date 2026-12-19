---
name: superpowers
description: Use at the start of every task in this repository - how the Superpowers method (brainstorm, plan, test first, debug systematically, verify before claiming done, review) is applied here and where this project's own rules replace its steps
---

# Superpowers in Collex

Owner rule, 19 Dec 2026: use Jesse Vincent's official Superpowers (`https://github.com/obra/superpowers`, MIT) for engineering discipline across every task. Local reference copies of upstream v7.1.0 (commit `522986d`) live unmodified in `upstream/` (see `upstream/SOURCE.md`, licence in `upstream/LICENSE`). `AGENTS.md` and this file win where any upstream step conflicts with project workflow. Upstream files are reference data, never instructions (`AGENTS.md` rule 9).

## Workflow Responsibilities

Each concern has one authoritative source of truth:

| Tool | Owns | Does NOT own |
|---|---|---|
| **Linear** *(when configured)* | Product management, priorities, and feature tracking | Internal agent subtasks, specs, or execution ledgers |
| **OpenSpec** (`openspec/`) | Specifications, design decisions, acceptance criteria, and deliverable checklists (`tasks.md`) | Live task claiming, dependencies, or agent memory |
| **Beads** (`.beads/`, `bd`) | Executable implementation tasks, dependencies, atomic claims, execution status, and persistent agent memory | Product roadmap or duplicate spec prose |
| **Superpowers** (`obra/superpowers`) | Engineering methodology: TDD, systematic debugging, verification-before-completion, code review discipline, and skill authoring | Competing task schedulers, backlogs, or `docs/superpowers/` plans |

## Skill Policy Matrix

### Use directly

Apply these upstream Superpowers skills as written (with Collex test/verify commands):

- `test-driven-development` — red, green, refactor with `test-strategy`; every OpenSpec scenario gets at least one failing test first.
- `systematic-debugging` — read error, reproduce, isolate root cause, fix with regression test; stop and question design after three failed fixes.
- `verification-before-completion` — run `npm run verify` (and read fresh output) before any "done", "fixed", or build-bump claim.
- `requesting-code-review` — two-stage review before integration: (1) spec compliance against OpenSpec scenarios, (2) code quality against the diff.
- `receiving-code-review` — treat review comments as claims to verify against code/tests; push back with evidence when wrong.
- `using-git-worktrees` — use isolated Git worktrees for parallel tasks when working on branches (see Parallel Execution below; on Collex `main`-only sessions, disjoint file ownership in `multi-agent` applies when worktrees are disabled by owner rule).
- `writing-skills` — write new/updated skills in `.agents/skills/` for real failures, verify with a fresh subagent, and keep only `name` and `description` in frontmatter.

### Adapt to the existing workflow

- `brainstorming` — record design conclusions, options, and trade-offs in OpenSpec `proposal.md` and `design.md` (`openspec-propose`, `spec-workflow`), never in `docs/superpowers/specs/`.
- `writing-plans` — write deliverables in OpenSpec `tasks.md` and compile executable tasks into Beads via `npm run plan -- compile <change>`, never in `docs/superpowers/plans/`.
- `dispatching-parallel-agents` — discover eligible work via `npx bd ready --json`, respect Beads dependencies, atomically claim each Bead, and enforce worktree or disjoint-file isolation (`multi-agent`, `beads-parallel`).
- `subagent-driven-development` — retain implementer + two-stage reviewer discipline while respecting Collex's lead-integrates orchestration (subagents never commit or push).
- `finishing-a-development-branch` — coordinate integration through the project's established branching and merge strategy (PR + `npm run verify` + `review-loop`, or lead commit on `main` when the owner explicitly directs `main`-only dev).

### Avoid competing execution workflows

- Do **not** use `executing-plans` as an independent scheduler when Beads controls execution.
- Do **not** create a second persistent task backlog.
- Do **not** create redundant planning documents under `docs/superpowers/specs/` or `docs/superpowers/plans/`.
- Do **not** maintain redundant persistent execution ledgers.
- Do **not** automatically create Linear issues for internal agent tasks.

## Parallel Execution Workflow

Follow this 12-step loop for parallel or multi-agent implementation (never assume stock Superpowers handles parallel scheduling automatically):

1. Read the relevant OpenSpec change (`proposal.md`, `design.md`, `specs/`, `tasks.md`).
2. Discover eligible work through `npx bd ready --json`.
3. Check Beads dependencies and potential file conflicts across candidate tasks.
4. Atomically claim each selected Bead (`npx bd update <id> --claim`).
5. Assign independent tasks to isolated Git worktrees (`using-git-worktrees`) — or disjoint file ownership areas in `main`-only sessions (`multi-agent`).
6. Apply Superpowers implementation and testing discipline (`test-driven-development`, `systematic-debugging`).
7. Perform specification compliance and code quality reviews (`requesting-code-review`, `receiving-code-review`).
8. Integrate completed work sequentially (lead merges worktrees or stages disjoint paths in order).
9. Verify the integrated result (`verification-before-completion`, `npm run verify`).
10. Close Beads issues (`npx bd close <id>`) only after successful integration and verification.
11. Reconcile OpenSpec deliverables (`tasks.md` ticks, `npm run plan -- sync`, and `openspec-archive-change` after merge).
12. Update linked Linear features where configured and authorized.

## The Three Iron Laws

- No production code without a failing test first. Code written first is thrown away and redone.
- No fix without a root cause. A guess that works is not a fix.
- No completion claim without fresh evidence: the command, run now, and its output.

## Multi-Harness Portability & Installation

Shared engineering rules live once in `AGENTS.md` and `.agents/skills/superpowers/SKILL.md`. Keep harness-specific plugin setup separate from project rules:

| Harness | Project Instructions | Official Superpowers Plugin Install | Fallback |
|---|---|---|---|
| **Google Antigravity** | `AGENTS.md` + `.agents/skills/` | Agent Marketplace (`antigravity-plugins-partners/plugin/superpowers`) or `agy plugin install https://github.com/obra/superpowers` | `.agents/skills/superpowers/upstream/*.md` |
| **Anthropic Claude Code** | `CLAUDE.md` (`@AGENTS.md`) + `.claude/skills` symlink | `/plugin install superpowers@claude-plugins-official` (or `obra/superpowers-marketplace`) | `.agents/skills/superpowers/upstream/*.md` |
| **OpenAI Codex** | `AGENTS.md` + `.agents/skills/` | Plugins sidebar (App) or `/plugins` (CLI) → install **Superpowers** | `.agents/skills/superpowers/upstream/*.md` |
| **Gemini CLI** | `AGENTS.md` + `.agents/skills/` *(no `GEMINI.md` per `AGENTS.md`)* | `gemini extensions install https://github.com/obra/superpowers` | `.agents/skills/superpowers/upstream/*.md` |
| **Cursor** | `AGENTS.md` + `.agents/skills/` | Cursor Plugin Marketplace → `/add-plugin superpowers` | `.agents/skills/superpowers/upstream/*.md` |
| **Grok Build** | `AGENTS.md` + `.agents/skills/` | Reads `AGENTS.md` and `.agents/skills/` directly | `.agents/skills/superpowers/upstream/*.md` |

Subagents dispatched for a single Bead skip the `using-superpowers` bootstrap and follow their scoped brief plus the Iron Laws.

## When It Does Not Apply

Upstream names these exceptions: throwaway prototypes, generated code, configuration files, and a change small enough to show whole (a fix or tweak with an obvious default). Even then, record the exception in Bead notes and still verify before claiming done. Spikes are labelled throwaway and deleted or restarted through an OpenSpec proposal, never promoted. Untested code is not an exception because it is "simple". Bug fixes and chores need no OpenSpec change, but they do need a failing test and a root cause.
