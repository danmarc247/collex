# Agentic Engineering Guide

This repository uses three official upstream frameworks with strict, non-overlapping responsibilities:

- **OpenSpec** (`https://github.com/Fission-AI/OpenSpec`) — Requirements, specifications, technical design, and acceptance criteria (`openspec/`).
- **Beads** (`https://github.com/gastownhall/beads`) — Executable tasks, blocking dependencies, atomic claims, execution state, and persistent agent memory (`.beads/`, Dolt-backed).
- **Superpowers** (`https://github.com/obra/superpowers`) — Engineering methodology: TDD, systematic debugging, verification-before-completion, code review, and skill authoring.
- **Linear** *(optional, not currently configured)* — Product management and business priorities only. Never auto-export internal engineering tasks.
- **Git** — Source code, version history, and branch/worktree isolation.

## 1. Installation & Onboarding

### macOS (recommended)
```bash
brew install beads openspec
```

### Node / Project-Local Dependencies
Both `@beads/bd@1.4.0` and `@fission-ai/openspec@2.4.1` are also pinned in `package.json` (`npm install`). Avoid installing extra duplicate copies through other package managers.

### Verify Installation
```bash
bd version
openspec --version
bd doctor --check=artifacts --check=conventions --check=pollution
openspec validate --all
```

### Superpowers Plugin per Coding Harness
Shared engineering rules live once in [`AGENTS.md`](../AGENTS.md) and [`.agents/skills/`](../.agents/skills/). Install the official Superpowers plugin natively in your harness:

| Harness | Project Rules | Superpowers Plugin Install |
|---|---|---|
| **Google Antigravity** | `AGENTS.md` + `.agents/skills/` | Agent Marketplace (`antigravity-plugins-partners/plugin/superpowers`) or `agy plugin install https://github.com/obra/superpowers` |
| **Claude Code** | `CLAUDE.md` (`@AGENTS.md`) + `.claude/skills` | `/plugin install superpowers@claude-plugins-official` |
| **OpenAI Codex** | `AGENTS.md` + `.agents/skills/` | Plugins sidebar (App) or `/plugins` (CLI) → install **Superpowers** |
| **Gemini CLI** | `AGENTS.md` + `.agents/skills/` *(no `GEMINI.md`)* | `gemini extensions install https://github.com/obra/superpowers` |
| **Cursor** | `AGENTS.md` + `.agents/skills/` | Cursor Plugin Marketplace → `/add-plugin superpowers` |
| **Grok Build** | `AGENTS.md` + `.agents/skills/` | Reads `AGENTS.md` + `.agents/skills/` directly |

When a harness does not have the plugin installed, `.agents/skills/superpowers/upstream/*.md` provides unmodified reference copies of upstream v7.1.0 (`522986d`).

## 2. Available Project Integration Skills

Stored portably under `.agents/skills/` (symlinked to `.claude/skills` via `scripts/link-skills.sh`):

- `superpowers` — Policy matrix, Iron Laws, and 12-step parallel workflow.
- `openspec-to-beads` — Idempotent OpenSpec → Beads epic/task import with `spec_id`, JSON metadata, dependency wiring, cycle checks, and `--dry-run` preview.
- `execute-beads` — Dependency-aware sequential/parallel execution with atomic claims, unique worker actors, Git worktree isolation, review gates, and lease recovery.
- `reconcile-progress` — Truthful reconciliation of Beads state + verified integration/acceptance evidence back to `openspec/changes/<change>/tasks.md`.
- `openspec-*` (`propose`, `explore`, `apply-change`, `update-change`, `sync-specs`, `archive-change`) — Generated OpenSpec 2.x lifecycle skills.
- `beads-tasks`, `beads-parallel`, `multi-agent` — Beads operations and Collex-specific parallel wave rules.

## 3. Starting a New Specification

1. Brainstorm requirements and trade-offs using `openspec-explore` / `openspec-propose` (never write plans to `docs/superpowers/`).
2. Author `proposal.md`, `specs/<capability>/spec.md`, `design.md`, and `tasks.md` under `openspec/changes/<change>/`.
3. Keep `tasks.md` focused on independently verifiable deliverables. Declare blocking dependencies with `(depends: 1.1, 1.2)` when ordering matters.
4. Validate structure: `openspec validate <change>`.

## 4. Generating Beads Tasks

Preview before mutating Beads, then run the idempotent import:

```bash
node scripts/spec-beads-bridge.ts import <change> --dry-run
node scripts/spec-beads-bridge.ts import <change>
```

Each change creates/reuses one Beads epic (`--spec-id openspec:<change>`) and child tasks (`--parent <epicId>`, `--spec-id openspec:<change>#<taskId>`, `--metadata '{"openspec_change":"...","openspec_task":"..."}'`). Repeated imports never create duplicates.

## 5. Executing Tasks Sequentially

```bash
bd ready --json
bd update <id> --claim --actor lead
# Apply Superpowers TDD: red -> green -> refactor
npm run verify
bd update <id> --set-metadata integration_verified=true --set-metadata acceptance_verified=true
bd close <id>
```

## 6. Executing Tasks in Parallel

1. Default worker concurrency limit is **3** (configurable). Serialize tasks with overlapping files, shared interfaces, migrations, or shared generated assets.
2. Assign each worker a unique `--actor` (`worker-1`, `worker-2`, `worker-3`) and claim atomically (`bd update <id> --claim --actor worker-1`).
3. Isolate each worker in a Git worktree (`bd worktree create w1 --branch feat/w1` — automatically shares `.beads/` via git common dir).
4. Workers implement with TDD, run scoped tests, self-review, and report evidence without merging.
5. The coordinator reviews each diff (spec compliance + code quality), integrates branches sequentially, runs `npm run verify` on the integrated tree, records `integration_verified=true` & `acceptance_verified=true`, and closes each Bead.

## 7. Reconciling Progress

```bash
node scripts/spec-beads-bridge.ts reconcile <change> --dry-run
node scripts/spec-beads-bridge.ts reconcile <change>
```

Checkboxes in `tasks.md` are checked `[x]` ONLY when all linked Beads tasks are `closed` AND have verified integration + acceptance metadata. Reopened tasks or failed integrations automatically stay `[ ]` (or untick `[x]` → `[ ]`).

## 8. Recovering Interrupted Sessions

- Inspect live claims: `bd list --status=in_progress --json`.
- Keep long-running worker leases alive: `bd heartbeat`.
- Reclaim stale claims from dead workers: `bd reclaim --older-than 10m` (or targeted `bd reclaim --id <id> --older-than 0s`).
- Clean up stale worktrees: `bd worktree list` and `bd worktree remove <name>`.

## 9. Completing & Archiving a Change

1. Confirm `node scripts/spec-beads-bridge.ts reconcile <change>` shows all required deliverables `[x]`.
2. Run `npm run verify` (includes `openspec validate --all`).
3. Sync specs and archive using `openspec-archive-change`.
4. Push Dolt issue state explicitly when syncing remotes (`bd dolt push`; Git does not automatically sync Dolt issue state).

## 10. Updating Frameworks Safely

- Check release notes before upgrading `beads`, `openspec`, or `superpowers`.
- Upgrade one tool at a time (`brew upgrade beads`, `brew upgrade openspec`, or pin in `package.json`), then re-run `bd doctor --check=artifacts --check=conventions --check=pollution`, `openspec validate --all`, and `npx vitest run tests/unit/workflow/agenticWorkflow.test.ts`.
- Never run destructive database resets or overwrite customized skills in `.agents/skills/`.

## 11. Troubleshooting

- **Multiple `bd` binaries in PATH:** `node_modules/.bin/bd` and `/opt/homebrew/bin/bd` are both `1.4.0`; use `bd` (Homebrew) or `npx bd` consistently.
- **Embedded Dolt `bd doctor`:** Full `bd doctor` requires server mode; in embedded mode run `bd doctor --check=artifacts`, `--check=conventions`, and `--check=pollution`.
- **Worktree cannot see Beads:** Ensure worktrees are created under the same Git repo (`bd worktree create` or `git worktree add`), which shares `.beads/` via Git's common directory.
- **Skipped tests:** Never mark `acceptance_verified=true` if required tests were skipped.

## 12. Verb-Based Workflow Routing

Interpret the following verbs as explicit workflow instructions across all coding harnesses (semantically, case-insensitively, and across synonyms or other languages):

| Verb | Primary framework | Skill or operation |
|---|---|---|
| **Brainstorm** | Superpowers | `brainstorming` |
| **Explore** | OpenSpec | Explore requirements, context and feasibility |
| **Research** | Agent | Investigate technologies, documentation and alternatives |
| **Propose** | OpenSpec | Create a change proposal |
| **Specify** | OpenSpec | Define behavioral requirements and acceptance scenarios |
| **Design** | Superpowers + OpenSpec | Develop architecture and update `design.md` |
| **Plan** | Superpowers + OpenSpec | Apply `writing-plans` methodology to the OpenSpec change |
| **Decompose** | Beads | `openspec-to-beads` |
| **Prioritize** | Beads | Analyze priorities, dependencies and critical paths |
| **Execute** | Beads + Superpowers | `execute-beads` |
| **Parallelize** | Beads + Superpowers | `execute-beads` with concurrent workers |
| **Implement** | Superpowers + Beads | `test-driven-development` for the selected task |
| **Resume** | Beads | Recover execution state and continue eligible work |
| **Debug** | Superpowers | `systematic-debugging` |
| **Test** | Superpowers | `test-driven-development` and regression testing |
| **Review** | Superpowers | `requesting-code-review` |
| **Revise** | OpenSpec | Update existing change artifacts consistently |
| **Verify** | Superpowers + OpenSpec | `verification-before-completion` and specification verification |
| **Integrate** | Git + Superpowers | Coordinate branch integration and combined testing |
| **Reconcile** | Beads + OpenSpec | `reconcile-progress` |
| **Synchronize** | Beads + Linear | Synchronize authorized external issue references |
| **Status** | Beads + OpenSpec | Report progress, dependencies and blockers |
| **Audit** | All | Inspect consistency, quality and workflow compliance |
| **Archive** | OpenSpec | Finalize and archive the verified change |
| **Document** | Project documentation | Update relevant technical documentation |
| **Refactor** | Superpowers + Beads | Improve implementation while preserving behavior |
| **Release** | Project release workflow | Prepare and validate a release |

### Routing Rules

1. Recognize verbs semantically, case-insensitively, and across synonyms/languages.
2. Execute multi-verb requests in their requested logical order; explicit user instructions take precedence.
3. Never start implementation during brainstorming, exploration, research, proposal, specification, or design unless explicitly requested.
4. Reuse existing specifications, decisions, plans, and issues; never create competing backlogs or specification hierarchies.
5. Respect single-owner boundaries: OpenSpec (specs/design), Beads (tasks/deps/state), Superpowers (methodology/QA), Linear (external product/priorities).
6. Report unavailable skills and fall back to an equivalent supported workflow where possible.
7. `Status`, `Audit`, and `Research` are read-only by default.
8. Parallel execution requires independent tasks, atomic claims, isolated worktrees, and coordinated integration.
9. Never treat `Verify`, `Integrate`, or `Archive` as implicit authorization to publish, deploy, or push; `Release` prepares/validates a release while external publication/deployment requires authorization.
10. Do not proceed past the user's requested scope; native skill activation remains available alongside verb routing.

### Compound Instructions

- **Brainstorm and propose** — Explore alternatives and create an OpenSpec proposal.
- **Specify and design** — Define acceptance scenarios and technical architecture.
- **Plan and decompose** — Prepare implementation deliverables and generate the Beads dependency graph.
- **Execute in parallel** — Dispatch independent, eligible Beads tasks to isolated workers.
- **Resume and parallelize** — Recover persistent execution state and continue available work concurrently.
- **Review and verify** — Perform implementation review and specification verification.
- **Integrate and reconcile** — Integrate completed work, validate it, and reconcile progress.
- **Verify and archive** — Confirm acceptance, synchronize specifications, and archive the completed change.
- **Audit and report** — Inspect the complete engineering environment without modifying it.
