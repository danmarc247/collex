# Agentic Engineering Guide

This repository uses three official upstream frameworks with strict, non-overlapping responsibilities:

- **OpenSpec** (`https://github.com/Fission-AI/OpenSpec`) — Requirements, specifications, technical design, and acceptance criteria (`openspec/`).
- **Beads** (`https://github.com/gastownhall/beads`) — Executable tasks, blocking dependencies, atomic claims, execution state, and persistent agent memory (`.beads/`, Dolt-backed).
- **Superpowers** (`https://github.com/obra/superpowers`) — Engineering methodology: TDD, systematic debugging, verification-before-completion, code review, and skill authoring.
- **Linear** *(optional, not currently configured)* — Product management and business priorities only. Never auto-export internal engineering tasks.
- **Git** — Source code, version history, and integration on main.

## 1. Installation & Onboarding

Run `npm run bootstrap` from the checkout with Git, Bash, Node 22.20+ on a supported
Node release and npm. The same command runs in GitHub Actions. It restores the
application and Nx from separate lockfiles, provisions the native Beads CLI and
checksum-verified OPA, checks the shared skill link, selects Chrome or provisions
Playwright Chromium, and runs installation checks. Run it between agent sessions
because npm ci replaces node_modules. Asset conversion and optional host tools
stay separate. Existing Beads data and user settings are preserved.

Local setup initializes a missing Beads database. CI uses disposable Beads fixtures.
Use native `node_modules/.bin/bd ready --json` for current scheduling. Viewer
integration is retired because the exported JSONL can lag the live database.

Run `npm run health` for a summary or `npm run --silent health -- --json` for
structured results. Required installation failures return a nonzero exit code.
Optional local integrations, missing evidence and unavailable harnesses appear
separately. PATH discovery cannot verify agent credentials or native plugins.
The checks can refresh Nx caches. They never install packages or run game tests.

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
- `execute-beads` — Dependency-aware sequential/parallel execution with atomic claims, unique worker actors, disjoint file ownership on `main`, review gates, and lease recovery.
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
3. Use disjoint paths on main. Record ownership with the [coordination helper](engineering/agent-operations.md).
4. Workers implement with TDD, run scoped tests, self-review, and report evidence without merging.
5. The coordinator reviews each diff (spec compliance + code quality), integrates named paths sequentially, runs `npm run verify` on the integrated tree, records `integration_verified=true` & `acceptance_verified=true`, and closes each Bead.

## 7. Reconciling Progress

```bash
node scripts/spec-beads-bridge.ts reconcile <change> --dry-run
node scripts/spec-beads-bridge.ts reconcile <change>
```

Checkboxes in `tasks.md` are checked `[x]` ONLY when all linked Beads tasks are `closed` AND have verified integration + acceptance metadata. Reopened tasks or failed integrations automatically stay `[ ]` (or untick `[x]` → `[ ]`).

## 8. Recovering Interrupted Sessions

- Inspect live claims: `bd list --status=in_progress --json`.
- Keep long-running worker leases alive: `bd heartbeat`.
- Confirm the worker stopped and inspect partial edits before any targeted reclaim.
- Preserve independent worktrees. Exercise worktree cleanup only in a disposable fixture.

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

Use `npm run agent -- route "Compare the plans and report"` for ordered suggestions.
[Agent operations](engineering/agent-operations.md) describes coordination, harness checks and ADR lookup.
Explicit tools and scope take priority. Interpret grammar and the object before acting.
The routing helper never executes a suggestion. Read-only requests stay read-only.
Planning gives no implementation authority. Approval belongs to the owner.
Publishing, pushing, sending and deploying each require explicit authorization.

| Intent | German examples | Primary tool | Operation |
|---|---|---|---|
| Research | recherchiere,recherchieren | Agent research tools | Investigate external information |
| Recall | erinnere,abrufen | Basic Memory | Retrieve durable engineering knowledge |
| Remember | merke,speichern | Basic Memory | Store explicitly requested durable project knowledge |
| Learn | lerne,lernen | Basic Memory | Extract verified reusable lessons |
| Map | kartiere,abbilden | analyze-impact | Map source structure and relationships |
| Trace | verfolge,nachverfolgen | analyze-impact or verify-change | Trace callers, execution paths or scenario evidence |
| Impact | auswirkung,auswirkungen | analyze-impact + Nx | Explain affected code, interfaces and tasks without execution |
| Explore | erkunde,erkunden | OpenSpec | Investigate requirements and feasibility |
| Inspect | inspiziere,untersuche | Relevant framework | Examine existing artifacts and configuration |
| Explain | erkläre,erklären | Agent | Explain existing behavior without changing it |
| Brainstorm | brainstorming,ideenfindung | Superpowers | Explore alternatives and clarify requirements |
| Compare | vergleiche,vergleichen | Agent + Superpowers | Evaluate alternatives against consistent criteria |
| Propose | vorschlagen,vorschlag | OpenSpec | Create a change proposal |
| Specify | spezifiziere,spezifizieren | OpenSpec | Define requirements and acceptance scenarios |
| Design | entwirf,entwerfen | Superpowers + OpenSpec | Develop technical design |
| Architect | architektur | OpenSpec + dependency-cruiser | Define architecture and enforceable boundaries |
| Decide | entscheide,entscheiden | OpenSpec + ADR | Record an agreed architectural decision |
| Revise | überarbeite,überarbeiten | OpenSpec | Update existing change artifacts |
| Document | dokumentiere,dokumentieren | Project documentation | Maintain authoritative documentation |
| Plan | plane,planen | Superpowers + OpenSpec | Produce implementation deliverables |
| Decompose | zerlege,zerlegen | openspec-to-beads | Create or reconcile the execution graph |
| Triage | triagiere,triage | Beads (Viewer disabled) | Identify actionable and high-impact tasks |
| Prioritize | priorisiere,priorisieren | Beads | Establish execution priorities |
| Schedule | terminiere,terminieren | Beads + graph analytics | Determine dependency-aware execution order |
| Estimate | schätze,schätzen | Beads + analysis | Estimate implementation effort and uncertainty |
| Unblock | entsperre,entsperren | Beads | Investigate and resolve eligible blockers |
| Gate | freigabebedingung | Beads Gates | Establish an external execution dependency |
| Execute | ausführen,ausführung | execute-beads | Process eligible implementation tasks |
| Implement | implementiere,implementieren | Superpowers + Beads | Implement the selected task |
| Parallelize | parallelisiere,parallelisieren | execute-beads | Dispatch independent workers |
| Isolate | isoliere,isolieren | multi-agent or Worktrunk | Assign disjoint files on main or prepare an authorized fixture worktree |
| Claim | beanspruche,beanspruchen | Beads | Atomically claim eligible work |
| Reserve | reserviere,reservieren | Beads or MCP Agent Mail | Reserve shared file paths |
| Coordinate | koordiniere,koordinieren | coordinate-agents | Coordinate active independent workers |
| Handoff | übergabe,übergeben | Beads + Agent Mail | Transfer resumable execution context |
| Resume | fortsetzen,weiterarbeiten | Beads | Recover and continue existing work |
| Recover | wiederherstellen | Beads + Worktrunk | Inspect and recover interrupted execution |
| Pause | pausiere,pausieren | Coordinator | Stop new dispatch and preserve current progress |
| Integrate | integriere,integrieren | Lead + Git | Combine verified work in the authorized workspace |
| Cleanup | aufräumen | Worktrunk | Clean up only explicitly authorized completed worktrees |
| Debug | debugge,debuggen | Superpowers | Perform systematic root-cause analysis |
| Fix | behebe,beheben,repariere | Superpowers + Beads | Reproduce and correct a defect |
| Refactor | refaktoriere,refaktorieren | Superpowers + impact analysis | Improve internal structure while preserving behavior |
| Test | teste,testen | Verification plan + project runners | Execute relevant automated tests |
| TDD | testgetrieben | Superpowers | Apply red-green-refactor discipline |
| Enforce | durchsetzen | dependency-cruiser + OPA + executor | Apply approved boundary and verification rules |
| Simulate | simuliere,simulieren | Playwright | Execute reproducible browser scenarios |
| Capture | aufnehmen | Playwright | Collect screenshots and execution evidence |
| Benchmark | benchmarke | Performance tooling | Measure reproducible performance |
| Profile | profiliere,profilieren | Performance tooling | Identify runtime bottlenecks |
| Optimize | optimiere,optimieren | Analysis + testing | Improve measured performance or resource usage |
| Regression-test | regressionstest | Automated tests | Check previously working behavior |
| Annotate | annotiere,annotieren | Plannotator | Open interactive document or code annotation |
| Review | begutachte,begutachten | review-change | Perform independent implementation review |
| Validate | validiere,validieren | OpenSpec | Check structural specification validity |
| Verify | prüfe,prüfen,überprüfe,verifiziere | verify-change | Explain the decision and check implementation against requirements |
| Prove | belege,nachweisen | Verification tooling | Demonstrate scenario-level acceptance evidence |
| Audit | auditiere,auditieren | audit-engineering | Inspect consistency and compliance |
| Approve | genehmige,genehmigen | Human decision | Record explicitly granted approval |
| Reconcile | abgleichen | reconcile-progress | Reconcile execution and acceptance state |
| Archive | archiviere,archivieren | OpenSpec | Archive a verified completed change |
| Release | freigabe | Release workflow | Prepare and validate release artifacts |
| Deploy | bereitstellen | Deployment workflow | Perform explicitly authorized deployment |
| Status | stand,zustand | Beads + OpenSpec | Report progress, workers and blockers |
| Visualize | visualisiere,visualisieren | BeadSpec + graph tools | Display relevant project relationships |
| Synchronize | synchronisiere,synchronisieren | Selected integration | Synchronize explicitly identified systems |
| Diagnose | diagnostiziere,diagnostizieren | Relevant framework | Investigate environment and integration failures |
| Configure | konfiguriere,konfigurieren | Relevant framework | Apply requested configuration changes |
| Upgrade | aktualisiere,aktualisieren | Package management | Evaluate and apply compatible upgrades |
| Maintain | pflege,pflegen | Framework tooling | Perform requested maintenance |
| Report | berichte,berichten | Agent | Produce a structured summary |
