# Establish the integrated agentic engineering environment for Collex

> **Installation prompt for a future, explicitly requested setup.** Reading, reviewing, editing or committing this file does not authorize installation. When the owner asks you to run this prompt, follow the instructions below.

Read [INTENTION.md](INTENTION.md) first. Collex is a personal project for learning how to track dependencies when several coding agents change the same system. The test of this environment is whether a new agent can explain what a change affects, what should stay untouched, how to verify its prediction and where the architect still needs to decide.

On an installation request, inspect the existing environment, complete the approved integrations, validate them and leave a reproducible handoff. Carry the work through to the extent authorized. Preserve the game, its development experience and the work of other agents. Use English for project documentation, configuration comments and instructions.

**Guide** · [Boundaries](#1-operating-boundaries) · [Ownership](#2-ownership-and-upstream-sources) · [Inspection](#3-inspect-before-installing) · [Workflow](#4-establish-the-shared-workflow) · [Verification stack](#5-build-dependency-aware-verification-in-four-reversible-stages) · [Examples](#6-prove-what-the-plan-means) · [Review](#7-connect-review-acceptance-and-durable-knowledge) · [Coordination](#8-integrate-project-skills-and-parallel-execution) · [Routing](#9-route-requests-by-intent) · [Gates](#10-apply-quality-gates-and-roll-out-in-observation-mode) · [Validation](#11-validate-in-a-disposable-repository) · [Report](#12-leave-a-maintainable-installation)

## 1. Operating boundaries

- Follow [AGENTS.md](AGENTS.md), the owner's current instructions and the project skills. Read [GAME.md](GAME.md), [ARCHITECTURE.md](ARCHITECTURE.md), [AGENT_HANDOFF.md](AGENT_HANDOFF.md), [INTENTION.md](INTENTION.md) and the existing [engineering documentation](docs/engineering/). Load `superpowers` first, then the relevant area skills. Use the existing Beads workspace for real work.
- Work on `main` in Collex. Keep independent agents in disjoint file areas. Exercise branch and worktree workflows in a separate disposable repository. Leave existing branches, worktrees, staged changes and unrelated edits alone.
- Reuse the relevant OpenSpec change and Beads epic. For a new system, a new package or more than a day of work, present the proposal and wait for owner approval before implementing that part. Check for an existing approval first. Record design, risks, acceptance scenarios, migration and rollback in OpenSpec. Keep the sole Markdown task list in the change's `tasks.md`.
- During setup leave changes available for review. Do not commit, push Git or Dolt, create pull requests, publish workflows, release, deploy, contact external recipients or activate paid or hosted services. Only a separate owner instruction authorizes those actions.
- Keep tooling out of production dependencies. Preserve simulation determinism, renderer boundaries, game behaviour, assets, content, tests and golden files. Do not move source folders, add a second backlog, introduce an orchestration server or rewrite upstream packages.
- Support Claude Code, OpenAI Codex, Google Antigravity, Gemini CLI, Cursor, Grok Build and other compatible agents through shared skills and a harness-independent CLI. Target macOS, Linux and Windows/WSL where supported. State which combinations you actually exercised.

## 2. Ownership and upstream sources

Keep one authority for each question. Follow the links to the original projects and verify current documentation, releases, licences, maintenance, runtime and platform requirements, breaking changes and install methods before using them. Respect the repository's host access rules.

| Component | Responsibility |
|---|---|
| Owner and architect | Product intent, trade-offs, exceptions and human acceptance |
| [Linear](https://linear.app/docs), if connected | Product priorities and explicitly linked features |
| [OpenSpec](https://github.com/Fission-AI/OpenSpec) | Requirements, architecture decisions, scenarios and deliverables |
| [Beads](https://github.com/gastownhall/beads) | Executable work, dependency order, atomic claims and status |
| [Dolt](https://github.com/dolthub/dolt) | Versioned storage behind Beads and its project memory |
| Beads Gates | External prerequisites and their outcomes |
| [Superpowers](https://github.com/obra/superpowers) | Design, implementation discipline, debugging, review and verification |
| [Worktrunk](https://github.com/max-sixty/worktrunk) | Worktree lifecycle where worktrees are authorized |
| [Beads Viewer](https://github.com/Dicklesworthstone/beads_viewer) | Validated analytics over the Beads graph |
| [MCP Agent Mail](https://github.com/Dicklesworthstone/mcp_agent_mail) | Local coordination, threads and time-limited file reservations |
| [GitNexus](https://github.com/abhigyanpatwari/GitNexus), if eligible | Symbol lookup, callers, execution paths and refactoring context |
| [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) | Source dependency graph, reverse paths and executable architecture rules |
| [Nx](https://nx.dev/docs) | Project and task graphs, affected tasks, input tracking and local caching |
| [Vitest](https://vitest.dev/config/experimental) | Unit and browser tests and observed dependencies for supported pools |
| [Open Policy Agent](https://www.openpolicyagent.org/docs/) (OPA) | Rego decisions about applicable checks, exclusions and uncertainty |
| Project executor | Validate facts and decisions, enforce the authorized plan and collect results |
| [Plannotator](https://github.com/backnotprop/plannotator) | Interactive human annotation and review |
| [Playwright CLI](https://github.com/microsoft/playwright-cli) | Exploratory browser interaction by agents |
| [Playwright Test](https://github.com/microsoft/playwright) | Reproducible browser acceptance and visual evidence |
| [Handoffs Spec Check](https://github.com/jbatx/handoffs-spec-check) or its local equivalent | Scenario-to-test traceability |
| [BeadSpec](https://github.com/boardthatpowder/BeadSpec) | Graphical inspection of Beads and OpenSpec |
| [Basic Memory](https://github.com/basicmachines-co/basic-memory) | Reusable engineering knowledge and links to decisions |
| Git and GitHub Actions | Actual changes, version history and continuous integration |
| Coding agents | Investigation, predictions, implementation, review and explanations |

Beads answers “Who can work on this next?” Nx answers “Which executable tasks consume this input?” OPA answers “Which checks does this evidence justify?” Keep those decisions separate. A test result establishes what ran. The owner decides whether an outcome meets the design intent.

## 3. Inspect before installing

1. Record the OS, processor, Git revision, branch, working tree, index, worktrees, existing CI and active worker ownership. Inspect Git, GitHub CLI, Node.js, npm, pnpm, Yarn, Bun, Python, uv and Homebrew where present. Inventory tools without installing missing commands.
2. Inspect `package.json`, lockfiles, scripts, existing tests, `.github/`, `.config/`, `.agents/`, harness directories, plugins, hooks, MCP configuration and existing Linear integration. Read `CLAUDE.md` and any other existing harness instructions. Keep secrets and personal paths out of output.
3. Inspect `openspec/`, `.beads/` through supported commands, `docs/engineering/`, `.dependency-cruiser.cjs`, Vitest and Playwright configs. Look for an existing `dependency-aware-engineering` change, `nx.json`, `project.json` files, `engineering/`, `scripts/impact-plan.ts` and local installers. Distinguish committed configuration, unfinished work and verified installations. Coordinate ownership before touching in-flight files.
4. Classify each component as working, outdated, misconfigured, missing, incompatible or unavailable. Compare actual versions with the lockfile and CI. Record known failures and available verification evidence before attributing failures to installation.
5. Present a short installation delta, including additions, versions, licences, side effects, compatibility risks, required decisions and rollback. Reuse working components. If one is blocked, continue independent authorized work and record the precise limitation.

### Installation rules

Use free and open-source components. Prefer stable, exact versions and the existing npm lockfile. Prefer project-local development packages and verified native releases for shared CLI tools. Avoid duplicate global and local installations. Inspect installers, verify binaries against official checksums, preserve credentials and system protections, and keep machine-specific paths and caches out of Git. Do not require OpenCode, change shell profiles silently or enable external telemetry, cloud registration, scheduled jobs or background services.

Use installed CLI help and upstream documentation to validate every command. During inspection, avoid an `npx` invocation that could download a missing tool. Make repeat setup idempotent and record a rollback for each stage that preserves user data and prior configuration.

Check the Collex baseline of Node.js 22.20 or newer, TypeScript 7.1.2, Vite 8.4.4, Vitest and `@vitest/browser-playwright` 5.1.2, Playwright Test 1.66.1, dependency-cruiser 18.9.1 and Three.js 0.187.0 against the actual checkout. Treat these numbers as reference points. Verify current Nx peer ranges and test both local and CI runtimes. Investigate the [side-by-side TypeScript API and compiler setup](https://nx.dev/docs/kb/typescript-7) if necessary. Preserve the existing compiler and type-checking semantics. Inspect overrides explicitly. Do not hide peer conflicts with `--force`, `--legacy-peer-deps`, an unverified override or a silent downgrade.

### Resolve the installation method once per tool

Start with the checked-in [package scripts](package.json), [Nx configuration](nx.json), [impact planner](scripts/impact-plan.ts) and [verification guide](docs/engineering/dependency-aware-verification.md). Review `scripts/install-nx.mjs`, `scripts/install-opa.mjs` and the effects of `npm run tools:setup` before using any of them. A checkout can already contain the integration while the local machine still lacks a binary. Verify the lockfile, executable path, version and a representative operation separately.

Use the following as candidate entry points for an authorized install. Confirm current syntax and scope before running them. Skip every component already present and compatible.

| Component | Installation path to evaluate |
|---|---|
| Beads and OpenSpec | Restore the pinned `@beads/bd` and `@fission-ai/openspec` packages through npm. For a machine that needs a native CLI instead, review the macOS Homebrew formulae `beads` and `openspec`. Keep one active version per tool. |
| Superpowers | Check Claude Code's `/plugin install superpowers@claude-plugins-official`, the Codex marketplace, `agy plugin install https://github.com/obra/superpowers` and `gemini extensions install https://github.com/obra/superpowers` for the relevant installed clients. |
| Worktrunk and Viewer | Evaluate `brew install worktrunk` on macOS and the official `bv` release for the host. Review shell integration separately. |
| Agent Mail and Basic Memory | Use isolated Python environments. Inspect the Agent Mail installer and evaluate `uv tool install basic-memory` with a verified version pin. |
| GitNexus and dependency-cruiser | Apply the licence check first. Check for index-only mode (`gitnexus analyze --index-only`) if eligible. Use the existing local `depcruise` binary and configuration. |
| Plannotator, BeadSpec and Handoffs Spec Check | Use the official platform release, supported harness integration or compatible schema as appropriate. Trial schema changes in a fixture first. |
| Playwright | Check `@playwright/cli`, `playwright-cli install --skills=agents` and the project copy of `@playwright/test`. Match browser binaries to the selected version. |
| Nx, Vitest and OPA | Follow the four stages in section 5. Reuse compatible project installers. Dependency recording is a Vitest setting. |

## 4. Establish the shared workflow

### Beads, Dolt and OpenSpec

Prefer the pinned project CLIs. Inspect `bd version`, `bd init --help`, `bd setup --list`, `bd doctor`, `bd ready --json`, `bd list --json`, `openspec --version` and `openspec init --help` where supported. Resolve the intended workspace before issuing mutations. Start project sessions with `bd prime` and `bd ready`.

Initialize only a genuinely new workspace after reviewing generated hooks and files. Preserve existing schemas, specifications, active changes, project instructions, data, actor identities and the Dolt synchronization strategy. Never auto-repair, migrate or reinitialize a live database. Verify persistent storage, dependencies, visibility and atomic claims with independent identities in a fixture.

Enable exploration, proposals, requirements, scenarios, design, deliverables, verification, synchronization and archival. Reuse the existing `npm run plan` bridge and inspect any existing `scripts/spec-beads-bridge.ts`. Preserve stable IDs and the same epic across repeat imports. Confirm preview and reconciliation behaviour before writing. Keep Linear optional and never create internal implementation issues there automatically.

### Superpowers and harnesses

Use the official integration for each available harness. Check the existing Claude Code plugin, Codex marketplace, Antigravity plugin support, Gemini CLI extension support and local references before adding another copy. Where native installation is unavailable, use the repository's portable skills and report remaining manual steps.

Apply brainstorming to the OpenSpec proposal and design. Put deliverables in `tasks.md` and execution state in Beads. Use test-first development, systematic debugging, independent specification and code review, review feedback, verification before completion and skill authoring. Keep existing documents intact. Avoid parallel planning trees under `docs/superpowers/` and competing sequential schedulers.

### Planning, isolation and communication

**Beads Viewer.** Verify supported `bv` robot modes for triage, plan, next and insights. Compare IDs, counts, open and closed states, dependencies, blocked and ready tasks against native Beads in a non-empty disposable Dolt fixture. Change the fixture and repeat to detect stale JSONL. An unexpectedly empty view proves nothing. Disable scheduling through `bv` on any mismatch and use native Beads. Never substitute another Beads implementation. Use validated analytics for priorities, cycles, bottlenecks and critical paths.

**Worktrunk.** Inspect `wt --version`, `wt --help`, shell integration and `.config/wt.toml`. Preserve existing hooks. In the disposable repository, use one sibling worktree per worker and the convention `agent/<bead-id>-<short-description>`. Verify supported lifecycle hooks for environment preparation, dependency setup, generated configuration, unique ports, isolated outputs and caches, applicable checks, integration, reconciliation and safe cleanup. Confirm every worker sees the same fixture Beads workspace. Keep this mode separate from Collex's shared checkout on `main`.

**MCP Agent Mail.** Use an isolated Python environment and one authenticated, project-scoped localhost instance where supported. Preserve other MCP clients and servers. Map identities, mailbox threads and expiring reservations to Beads IDs and a shared project identity. Test renewal, conflicts, release and recovery with isolated identities. Treat reservations as advisory unless enforcement is demonstrated. Fall back to Beads claims and disjoint file ownership when unavailable.

**Beads Gates.** Inspect `bd gate --help` and supported dry runs. Model human decisions, timers, dependent issues, required checks and authorized GitHub results. Exercise pull request gates only in an applicable fixture. Keep success, failure, cancellation, skipped, pending and unavailable distinct. Only a verified success satisfies a required check.

## 5. Build dependency-aware verification in four reversible stages

### Stage 1. Compare source dependencies with observed test dependencies

Extend the existing dependency-cruiser configuration. Include `src/`, tests and relevant scripts in impact queries. Preserve architectural checks and existing architecture tests. Export machine-readable direct, transitive and reverse dependencies with paths from consumers to inputs. Distinguish runtime, dynamic and type-only imports. Explain unresolved imports and relationships outside the graph.

Check layer direction, public interfaces, cycles, unauthorized deep imports, missing and deprecated dependencies, and production imports of development packages. Baseline known exceptions narrowly if needed. Prevent new violations and track remediation once in Beads. Connect the checks to design review, CI and authorized integration hooks.

Evaluate GitNexus against the current licence and the project's open-source rule before installation. If either precludes use, keep it disabled and use dependency-cruiser, TypeScript language services and direct source inspection. Where eligible, prefer index-only analysis after checking CLI help. Preserve agent files and hooks. Isolate indexes by checkout and identify the revision and uncommitted changes they represent. Verify important claims against source.

Before decomposition, identify changed symbols, callers, callees, execution paths, shared contracts and likely file conflicts. Convert actual ordering constraints into Beads dependencies. Keep a proposed impact prediction separate from the observed diff.

Enable `test.experimental.recordDependencies` for supported Vitest pools in `vitest.config.ts`. Preserve the separate browser config. Verify the installed version's behaviour for `vitest related`, `--changed`, cold caches, stale records, partial runs, mock replacements, dynamic imports, changes to configuration and added or deleted files. Prefer Git comparisons for shared and CI runs. Keep records local and isolate concurrent writers.

Recordings describe previously loaded modules. They can miss filesystem fixtures, externalized imports and paths that never ran. Browser and typecheck pools may have no records. Model browser tests, Playwright URLs, story files, assets and generated inputs separately. A missing record cannot establish that a test is unaffected. Demonstrate a conservative fallback for incomplete or obsolete evidence.

### Stage 2. Add Nx around existing commands

Start with minimal Nx core and explicit targets that call existing npm scripts. Evaluate `@nx/js`, `@nx/vite`, `@nx/vitest`, `@nx/playwright` and the Nx MCP server individually. Add only compatible integrations that provide a demonstrated benefit. Preserve npm, Biome, Vite, the source layout and existing entry points. Keep computation local with Nx Cloud and telemetry disabled.

Represent simulation, engine, game, HUD, story, assets, engineering infrastructure and the three test environments as logical boundaries where useful. Define each target's actual inputs, outputs, environment, ordering constraints and cache behaviour. Distinguish execution order from data flow. Check these relationships in particular.

| Target | Inputs and effects to model |
|---|---|
| Type checking, lint and architecture | Included source and test files, relevant configurations, scripts and tool versions |
| Unit and browser tests | Respective test configs, relevant source, setup, fixtures, baselines, browser and environment |
| Story compilation | Ink sources, includes, compiler and build script produce `public/story/collex.json` |
| Asset processing | Manifests, raw inputs, converters and versions produce optimized assets and the generated manifest |
| Production build | Application, public files, generated inputs, Vite configuration and `BASE_PATH` produce `dist/` |
| Development data | Inspect `scripts/vite-devdata.mjs`. With `DEVDATA_SNAPSHOT=1`, model Beads, OpenSpec and Ink snapshot generation explicitly. Emit only to the internal build output. Exclude legacy `public/dev/` and Nx metadata from all copies |
| End-to-end tests | Built game, preview server, browser, test files, seeds, configuration and goldens. Make the URL dependency explicit |
| OpenSpec and traceability | Schemas, change artifacts, verification tables, referenced files and checker code |
| OPA checks and tests | Policies, schemas, fixtures, evaluator and pinned OPA binary |

Cache only reproducible results with complete input declarations. Exclude live Beads operations, external downloads, mutable snapshots, coordination, publishing and other side effects. Keep generated files from becoming accidental inputs to their own producers. Avoid restoring stale browser results across environments. Verify invalidation with focused changes.

Use supported Nx affected analysis and JSON explanations such as `nx affected -t build test --explain=stdout`, substituting actual target names. Explicitly select a meaningful comparison base on `main`. Distinguish an empty diff from an unavailable base. Planning must explain selection without running the targets.

### Stage 3. Make the verification decision in OPA

Install a pinned, supported OPA CLI from verified upstream releases, locally and reproducibly for macOS and Linux CI. Support Windows/WSL where possible. Use Rego v1 and local CLI evaluation without a daemon, hosted control plane, Docker or Kubernetes.

Reuse existing paths where present. Keep the following responsibilities visible.

| Location | Responsibility |
|---|---|
| `engineering/policies/verification.rego` | Select gates and checks with reasons |
| `engineering/policies/architecture.rego` | Evaluate architectural evidence and exceptions |
| `engineering/policies/dependencies.rego` | Evaluate completeness, freshness and uncertainty |
| `engineering/policies/*_test.rego` | Native policy tests, including negative cases |
| `engineering/schemas/impact-input.schema.json` | Validate input facts |
| `engineering/schemas/verification-plan.schema.json` | Validate the returned decision |
| `engineering/fixtures/` | Reproducible cases with expected outcomes |
| `scripts/impact-plan.ts` or existing equivalent | Collect facts, evaluate policy, validate decisions and dispatch approved checks |

**Inputs.** Supply the comparison base and head, working-tree identity, staged, unstaged and untracked paths, both sides of renames, additions and deletions. Include relevant configuration changes, Nx tasks and reasons, dependency paths, runtime records, OpenSpec scenario links, architectural constraints, execution context, authorized owner instructions, tool versions and evidence freshness. Preserve the difference between an explicit hypothetical file list and a real diff. Use base-side evidence for deleted files.

**Outputs.** Return schema-validated JSON with required and excluded check IDs, reasons and evidence for each, unresolved dependencies, applicable gates, owner decisions needed, policy version, analyzed revision and input fingerprint, evidence status and permission to execute. Distinguish confirmed impact, confirmed absence of impact and unknown impact. Make identical inputs yield the same decision.

**Execution.** Keep facts, policy and execution separate. Use a fixed registry of check IDs and validated arguments. Reject arbitrary commands, malformed or undefined decisions and unknown IDs. Recompute the plan when its inputs change. Treat missing tools, stale evidence and policy errors as explicit uncertainty. Widen affected checks or block the decision with a reason. Never convert an analysis failure into a successful empty plan. Test policies with `opa check` and `opa test --fail-on-empty` where supported.

### Stage 4. Expose one portable interface to agents and CI

Preserve existing commands. Implement or reconcile the following public interface. Explain available flags and return codes in the project documentation.

| Command | Contract |
|---|---|
| `npm run impact` | Describe the actual change, dependency paths and unresolved evidence |
| `npm run impact -- --base <revision>` | Compare against an explicit Git revision |
| `npm run impact -- --files INTENTION.md` | Analyze a hypothetical file set in isolation |
| `npm run impact -- --files src/sim/tuning/index.ts` | Show downstream consumers and uncertainty for the tuning module |
| `npm run impact -- --json` | Emit structured facts suitable for agents |
| `npm run architecture:check` | Enforce the repository's architectural rules |
| `npm run architecture:graph` | Export a machine-readable source graph |
| `npm run architecture:affected` | Explain affected consumers, including reverse paths |
| `npm run policy:check` and `npm run policy:test` | Validate Rego and run policy tests |
| `npm run verify:plan` | Produce an explained, machine-readable decision without executing it |
| `npm run verify:affected` | Explicitly execute selected checks and report results separately from the plan |
| `npm run verify:full` | Invoke the existing full verification chain |
| `npm run verify` | Preserve the full integration entry point during migration |

Keep analysis and planning read-only. They must never launch game tests, run builds, install packages, fetch data, mutate issues or modify tracked files. A valid plan may contain zero runtime checks. Keep CLI behaviour available without MCP. Expose the same evidence through supported agent integrations and document exactly where enforcement exists.

## 6. Prove what the plan means

**Select verification by dependency and behaviour.** File count, diff size and extension cannot decide which checks apply. Use the same change facts for every harness. Treat these examples as scenarios to demonstrate with isolated fixtures.

| Input | Expected plan |
|---|---|
| Prose-only `INTENTION.md`, `INSTALL-TOOLCHAIN.md` or README edit with no executable consumer | Document checks as applicable, zero game tests |
| OpenSpec Markdown | Applicable specification and trace checks. Include snapshot consumers when enabled |
| `AGENTS.md` or skill edit | Affected engineering consistency and routing checks |
| Rego or schema change | Policy checks, decision fixtures and executor contracts |
| Simulation combat rule | Reachable simulation tests and related behavioural scenarios |
| HUD CSS | Relevant browser and visual checks |
| Renderer or material | Rendering, visual and applicable performance evidence |
| Ink dialogue | Story compilation, narrative tests and downstream consumers |
| Asset manifest | Relevant source validation, pipeline and affected consumers |
| Dependency lockfile | Resolve changed packages and evaluate affected tools and runtime compatibility |
| Shared compiler configuration | Every affected compilation target |
| Missing base, stale records or unknown dependency | Explain uncertainty and apply a justified fallback |
| Mixed prose and code, a rename or a deletion | Include every affected consumer from the old and new paths |

### Entropy experiment

Use the question in [INTENTION.md](INTENTION.md). Predict what would happen if K-04 could stand still twice as long near alert enemies before Entropy rises. Compare your prediction with the [existing domain experiment](docs/engineering/domain-dependency-experiment.md). Do not edit gameplay or change accepted baselines.

Trace `RATING.stillSteps` from the tuning module through player stillness and `friction` to elite promotion, loot tier probabilities and HUD feedback. Investigate narrative and persistence implications as hypotheses. Identify the tests that assert the timer directly and the tests that could observe its consequences. Explain why changing one field and replacing the entire tuning module may call for different investigations.

Compare dependency-cruiser paths, Nx task selection, Vitest observations, OpenSpec traceability and agent reasoning side by side. Record confirmed links, plausible links, omissions, over-selection and a way to falsify each prediction. Where supported, compare fixed seeds and identical inputs in an isolated fixture. Leave the game design judgment to the owner.

## 7. Connect review, acceptance and durable knowledge

### Human review and browser evidence

Configure Plannotator through supported harness integrations while preserving hooks. Make proposal and requirements review, architecture and plan review, and integrated diff review available on request. Include deliverables, verification records and feedback. Respect explicit approval points without requiring human approval of every routine step. Only a human can grant human sign-off. Put agreed design decisions in OpenSpec and deduplicated actionable findings in Beads.

Reuse Playwright Test and the existing Vitest browser provider. Install missing supported Playwright CLI, project skills and browser engines for authorized platforms. Keep exploratory CLI interaction separate from repeatable Playwright acceptance. Preserve `test:e2e`, `test:smoke`, `test:visual`, `test:browser` and `e2e`. Demonstrate that each test selector collects its intended cases. Report missing coverage explicitly.

Preserve deterministic seeds, controlled simulation time and the existing test hooks. Use `/?test=1&seed=7&scene=tenement&forceWebGL=1` for a reproducible WebGL 2 example. Isolate browsers, storage, ports, outputs and traces. Collect console errors, failed network requests, state snapshots, screenshots and visual comparisons. Check draw calls, triangles, memory and frame times where relevant. Keep goldens under owner review. Avoid privileged production debug interfaces or gameplay changes for testing.

Use Chromium for the existing deterministic path. Check Firefox and WebKit compatibility where supported. Identify actual Safari and physical WebGPU observations separately. Headless measurements alone cannot establish real GPU performance. Follow `verify-game` and `review-loop` for applicable evidence and owner sign-off.

### Scenario traceability

Evaluate Handoffs Spec Check in a disposable repository against current OpenSpec schemas, artifact requirements, CI, organizational metadata and existing verification. Preserve customizations and the OpenSpec version. Use the existing `scripts/spec-trace-check.ts` and `npm run spec:trace` when they meet the requirements or when upstream adoption would be invasive. Maintain a single implementation.

Support `openspec/changes/<change-id>/verification.md` for stable scenario IDs, test paths or manual procedures, linked Beads IDs and evidence. Use the following format with actual references when populated.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| S-001 | Automated test path and case | Linked issue ID | Run ID, revision and result |
| S-002 | Manual WebGPU inspection procedure | Linked issue ID | Dated owner review |

Validate references and identify missing scenarios. Keep descriptions in OpenSpec. Require executed results or an actual manual record for acceptance. A path that exists proves only that the reference resolves. A skipped mandatory test cannot satisfy a scenario.

### BeadSpec and Basic Memory

Install BeadSpec from the correct upstream desktop release when supported. Preserve platform protections. If interactive installation is needed, document the exact remaining steps. Verify project selection, the correct local Beads API, issue IDs, counts, states, dependency graph and active OpenSpec changes. Keep it a frontend. Avoid duplicate imports and verify any claimed bidirectional synchronization on a fixture.

Use an isolated open-source Basic Memory installation, preferably through uv, and a configurable project-scoped knowledge location. Connect compatible local MCP clients without touching personal databases. Preserve portability to Obsidian, a dedicated engineering vault and remote Linux/WSL workstations.

Keep architectural decision records under stable ADR IDs. Store each decision once and index or link to its authoritative source. Capture verified lessons, debugging discoveries, performance findings, recurring failures, technical constraints, terminology and historical rationale. Keep task status in Beads. Exclude duplicate specs, execution logs, raw conversations, credentials, temporary reasoning and unverified claims.

## 8. Integrate project skills and parallel execution

Keep `AGENTS.md` concise and authoritative within its size limit. Reference shared policy through the existing `CLAUDE.md` and supported harness mechanisms. Respect Collex's prohibition on adding `GEMINI.md`. Avoid automatic appends and copied policy text. Reconcile conflicting guidance at its source through approved changes. Document how owner instructions, repository rules and executable policy interact.

Inspect `.agents/skills/` before adding anything. Reuse the existing Superpowers, Beads, OpenSpec, multi-agent, test-strategy, verify-game and review-loop skills. Keep each `SKILL.md` frontmatter limited to `name` and `description`. Specify activation, inputs, preconditions, procedure, outputs, failure handling, recovery and verification in the body. Prefer deterministic project-native scripts for identity mapping, state changes, validation and reconciliation. Keep policy decisions in Rego and reuse the CLI from every skill.

| Integration skill | Required behaviour |
|---|---|
| `openspec-to-beads` | Preview approved changes, reuse epics, preserve identifiers, map dependencies and reconcile changed deliverables idempotently |
| `execute-beads` | Discover eligible work, analyze conflicts, claim, coordinate workers and independent reviews, serialize integration and recover interrupted sessions |
| `reconcile-progress` | Preview status against evidence, detect missing links, update eligible checkboxes, handle reopened issues and respect Linear boundaries |
| `analyze-impact` | Trace proposed changes and actual diffs, interfaces, callers and conflicts. Combine graph evidence with source inspection |
| `verify-change` | Obtain an explained plan, run applicable checks when authorized, validate scenario coverage and produce an acceptance report |
| `review-change` | Review specification compliance first and implementation quality second. Offer Plannotator and deduplicate findings |
| `coordinate-agents` | Manage identities, ownership, reservations, stale workers and resumable handoffs with a Beads fallback |
| `maintain-knowledge` | Retrieve verified lessons and decision references, maintain provenance and avoid duplicates |
| `audit-engineering` | Inspect installation health, duplicate configuration, stale specs, broken links, execution drift, orphaned worktrees, architectural compliance and missing evidence read-only |

### Coordinator and worker protocol

Use delegation only when explicitly authorized and supported. Default to at most three implementation workers, configurable by the owner. Never infer safe concurrency from readiness alone.

1. Locate the active change, recall relevant decisions, inspect native Beads readiness and validate optional critical-path analysis. Predict affected files, generated outputs, shared interfaces, resources and integration conflicts.
2. Select independent tasks. Give each worker a distinct identity and an atomic Beads claim. Resolve failed claims before dispatch. Reserve shared paths where supported, announce relevant coordination needs and allocate disjoint ownership on `main`. In the isolated worktree exercise, assign one worktree per worker.
3. Give each worker the issue ID, change ID, acceptance criteria, constraints, paths, workspace, reservations, verification plan and handoff format. Workers preserve unrelated edits, apply Superpowers discipline, report new dependencies or risks and retain evidence and partial work. Workers never integrate independently.
4. Monitor dependencies and replenish available slots when prerequisites clear. Pause new dispatch on request. Recover interruptions by checking live ownership, reservations, partial diffs and evidence before reclaiming or reassigning work.
5. Arrange independent review against scenarios, then code quality. Serialize integration through the lead. Re-evaluate the combined diff, resolve conflicts and verify the integrated result. Close only successfully integrated issues. Reconcile OpenSpec progress and reopened items. Release reservations and record the next resumable state.
6. During installation, exercise the lifecycle with test identities in the fixture. Leave integration of setup changes in the real checkout to a separately authorized action.

## 9. Route requests by intent

Maintain one operational routing reference in the project documentation and link to it from the shared instructions. Use the vocabulary below as the installation specification. Interpret these verbs as user intents and map them to supported commands. Match English and German, case and grammatical variants, equivalent expressions, compound requests and explicitly named skills or tools. Follow the intended object and respect explicit limits.

Default to read-only behaviour for Research, Recall, Map, Trace, Impact, Explore, Inspect, Explain, Compare, Status, Audit, Diagnose and Report. A proposal or plan alone never starts implementation. An integration request grants no permission to push. Release preparation grants no permission to publish. Verify human approval at the point where it is required.

For example, route “trace a requirement” to scenario evidence and “trace a function” to source analysis. Optimize work order with Beads analytics and game performance with measurements. Review a proposal with OpenSpec and Plannotator, and an implementation with independent code review. Synchronize only the requested system.

### Discovery and knowledge

| Verb | Primary tool | Operation |
|---|---|---|
| Research | Agent research tools | Investigate external information |
| Recall | Basic Memory | Retrieve durable engineering knowledge |
| Remember | Basic Memory | Store explicitly requested durable project knowledge |
| Learn | Basic Memory | Extract verified reusable lessons |
| Map | analyze-impact | Map source structure and relationships |
| Trace | analyze-impact or verify-change | Trace callers, execution paths or scenario evidence |
| Impact | analyze-impact + Nx | Explain affected code, interfaces and tasks without execution |
| Explore | OpenSpec | Investigate requirements and feasibility |
| Inspect | Relevant framework | Examine existing artifacts and configuration |
| Explain | Agent | Explain existing behavior without changing it |

### Ideation and specification

| Verb | Primary tool | Operation |
|---|---|---|
| Brainstorm | Superpowers | Explore alternatives and clarify requirements |
| Compare | Agent + Superpowers | Evaluate alternatives against consistent criteria |
| Propose | OpenSpec | Create a change proposal |
| Specify | OpenSpec | Define requirements and acceptance scenarios |
| Design | Superpowers + OpenSpec | Develop technical design |
| Architect | OpenSpec + dependency-cruiser | Define architecture and enforceable boundaries |
| Decide | OpenSpec + ADR | Record an agreed architectural decision |
| Revise | OpenSpec | Update existing change artifacts |
| Document | Project documentation | Maintain authoritative documentation |

### Planning and scheduling

| Verb | Primary tool | Operation |
|---|---|---|
| Plan | Superpowers + OpenSpec | Produce implementation deliverables |
| Decompose | openspec-to-beads | Create or reconcile the execution graph |
| Triage | Beads + validated Beads Viewer | Identify actionable and high-impact tasks |
| Prioritize | Beads | Establish execution priorities |
| Schedule | Beads + graph analytics | Determine dependency-aware execution order |
| Estimate | Beads + analysis | Estimate implementation effort and uncertainty |
| Unblock | Beads | Investigate and resolve eligible blockers |
| Gate | Beads Gates | Establish an external execution dependency |

### Execution and coordination

| Verb | Primary tool | Operation |
|---|---|---|
| Execute | execute-beads | Process eligible implementation tasks |
| Implement | Superpowers + Beads | Implement the selected task |
| Parallelize | execute-beads | Dispatch independent workers |
| Isolate | multi-agent or Worktrunk | Assign disjoint files on main or prepare an authorized fixture worktree |
| Claim | Beads | Atomically claim eligible work |
| Reserve | MCP Agent Mail | Reserve shared file paths |
| Coordinate | coordinate-agents | Coordinate active independent workers |
| Handoff | Beads + Agent Mail | Transfer resumable execution context |
| Resume | Beads | Recover and continue existing work |
| Recover | Beads + Worktrunk | Inspect and recover interrupted execution |
| Pause | Coordinator | Stop new dispatch and preserve current progress |
| Integrate | Lead + Git | Combine verified work in the authorized workspace |
| Cleanup | Worktrunk | Clean up only explicitly authorized completed worktrees |

### Engineering and testing

| Verb | Primary tool | Operation |
|---|---|---|
| Debug | Superpowers | Perform systematic root-cause analysis |
| Fix | Superpowers + Beads | Reproduce and correct a defect |
| Refactor | Superpowers + impact analysis | Improve internal structure while preserving behavior |
| Test | Verification plan + project runners | Execute relevant automated tests |
| TDD | Superpowers | Apply red-green-refactor discipline |
| Enforce | dependency-cruiser + OPA + executor | Apply approved boundary and verification rules |
| Simulate | Playwright | Execute reproducible browser scenarios |
| Capture | Playwright | Collect screenshots and execution evidence |
| Benchmark | Performance tooling | Measure reproducible performance |
| Profile | Performance tooling | Identify runtime bottlenecks |
| Optimize | Analysis + testing | Improve measured performance or resource usage |
| Regression-test | Automated tests | Check previously working behavior |

### Review and acceptance

| Verb | Primary tool | Operation |
|---|---|---|
| Annotate | Plannotator | Open interactive document or code annotation |
| Review | review-change | Perform independent implementation review |
| Validate | OpenSpec | Check structural specification validity |
| Verify | verify-change | Explain the decision and check implementation against requirements |
| Prove | Verification tooling | Demonstrate scenario-level acceptance evidence |
| Audit | audit-engineering | Inspect consistency and compliance |
| Approve | Human decision | Record explicitly granted approval |
| Reconcile | reconcile-progress | Reconcile execution and acceptance state |
| Archive | OpenSpec | Archive a verified completed change |
| Release | Release workflow | Prepare and validate release artifacts |
| Deploy | Deployment workflow | Perform explicitly authorized deployment |

### Administration and reporting

| Verb | Primary tool | Operation |
|---|---|---|
| Status | Beads + OpenSpec | Report progress, workers and blockers |
| Visualize | BeadSpec + graph tools | Display relevant project relationships |
| Synchronize | Selected integration | Synchronize explicitly identified systems |
| Diagnose | Relevant framework | Investigate environment and integration failures |
| Configure | Relevant framework | Apply requested configuration changes |
| Upgrade | Package management | Evaluate and apply compatible upgrades |
| Maintain | Framework tooling | Perform requested maintenance |
| Report | Agent | Produce a structured summary |

## 10. Apply quality gates and roll out in observation mode

Select applicable gates from evidence, the requested action and the integration context. Distinguish the checks justified by the diff from checks mandated at an integration boundary. Explain both. For an isolated document edit, check content, references and the intended diff. Running the game requires a relevant dependency or an independent explicit requirement.

| Gate | Decision and evidence |
|---|---|
| G01 | OpenSpec structural validity for affected changes and schemas |
| G02 | Requirement and design coherence against intent and existing decisions |
| G03 | Execution graph integrity, including duplicate imports, cycles and missing links |
| G04 | Source impact, consumers, task inputs, scenario links and unresolved dependencies |
| G05 | Task ownership, workspace isolation and shared resource conflicts |
| G06 | Relevant implementation tests with commands and results |
| G07 | Type checking and linting for affected configurations and inputs |
| G08 | Architectural boundaries and newly introduced violations |
| G09 | Independent reviews of specification compliance and implementation quality |
| G10 | Relevant browser acceptance, visual evidence and required owner sign-off |
| G11 | Scenario-to-test mapping and actual verification evidence |
| G12 | Integrated verification against the combined revision and explicit integration policy |
| G13 | OpenSpec acceptance reconciliation with verified Beads progress |
| G14 | Durable knowledge, remaining risks and resumable handoff |

Report each gate as **Passed**, **Failed**, **Blocked**, **Skipped with justification** or **Not applicable**. A mandatory check that did not run remains unverified. Keep evidence and reasons for exclusions as well as inclusions. Never count a cache miss, an empty test selection or an unavailable external result as a passing test.

### CI and evaluation

Inspect existing GitHub Actions. Extend the existing workflow where appropriate and preserve its required jobs. Use the lockfile, pin actions appropriately, respect least privilege and production data boundaries, and keep secrets out of output. Cover installation, type checking, lint, applicable unit, integration and browser checks, architecture, build, OpenSpec, traceability and policy validation. Do not duplicate workflows or publish changes during setup.

Start in observation mode. Compute the proposed decision for the same revision as the existing integration run. Preserve mandatory gates and compare predictions against actual evidence. Keep the explicit full suite available for regression and integration checks. An advisory recommendation must not silently disable a gate.

Record each prediction before seeing results. Track missed failures, unnecessary selections, duration, cache effectiveness, incomplete graph edges, reproducibility and owner intervention. Separate pre-existing failures and flaky tests from attributable regressions. Use controlled fixtures or independently reviewed expectations to establish false positives and negatives. A passing test alone does not establish that running it was unnecessary.

Report disagreements and unresolved coverage. Introduce enforcement only after the owner reviews the evidence and approves the change. Document the enforcement point for each harness, the safe fallback if it fails and how to return to observation mode.

## 11. Validate in a disposable repository

Create an isolated fixture with a non-empty backlog, temporary identities, independent caches and no production credentials, remotes or links to the live Beads database. Prove the isolation before mutations. Do not create dummy tasks in the real project, send test messages to real recipients or create Linear issues. Keep every failure visible and preserve useful evidence without retaining secrets.

| Exercise | Evidence required |
|---|---|
| Specification lifecycle | Create a sample OpenSpec change and deliverables. Import twice. Confirm stable IDs, one epic, correct hierarchy, dependency edges and blocked versus ready results. Revise and reconcile without duplicates. |
| Ownership and workspaces | Race two identities for one claim and verify one winner. Create isolated fixture worktrees, confirm shared fixture Beads visibility and separate outputs, ports and worker environments. Also test disjoint ownership in a shared checkout. |
| Coordination and recovery | Verify supported reservations, conflicts, expiry, handoff, stale worker recovery and the fallback without Agent Mail. Compare Viewer results to native Beads before and after a state change. |
| Architecture and task graphs | Introduce a forbidden import in the fixture, show a failing check and reverse path, then correct it. Test runtime and type-only imports. Explain Nx target selection and verify cache reuse and invalidation on input changes. |
| Runtime records | Run representative Node tests, compare cold and warm selections, exercise an import change, missing records and a filesystem fixture. Run a representative browser scenario separately when supported. |
| Policy and execution | Exercise every case in section 6. Check a valid empty plan, missing and malformed evidence, a stale plan, unknown check IDs, an unavailable OPA binary and an attempted arbitrary command. Verify read-only planning and bounded execution. |
| Review and acceptance | Map scenarios to tests and manual procedures. Detect missing references, skipped checks and failed integration. Demonstrate partial completion, successful reconciliation, reopened issues and gate recovery. |
| Knowledge and portability | Retrieve an isolated decision by ADR ID. Demonstrate the routing table in English and German with compound requests. Check every installed harness and distinguish unavailable capabilities. |
| Repeatability and rollback | Repeat setup and compare configuration, hooks, MCP entries, tasks and generated files. Verify unrelated files are unchanged. Rehearse restoring prior configuration in the fixture without losing user data. |

## 12. Leave a maintainable installation

Reuse [docs/engineering/architecture.md](docs/engineering/architecture.md), [quality-gates.md](docs/engineering/quality-gates.md), [specification-traceability.md](docs/engineering/specification-traceability.md) and [docs/agentic-engineering.md](docs/agentic-engineering.md). Reconcile existing guides for dependency-aware verification and the domain experiment before creating new files.

Where the topic lacks an authoritative home, use `docs/engineering/agent-workflow.md`, `installation.md`, `verb-routing.md`, `parallel-execution.md`, `knowledge-management.md`, `troubleshooting.md` and `decisions/`. Link the shared instructions to the relevant skills and guides. Preserve `INTENTION.md` as the owner's statement.

Document versions, requirements, ownership, relevant paths, commands, skills, graph types, decisions, caching and invalidation, synchronization, recovery, upgrade procedures, limitations and rollback. Include a Mermaid diagram of the decision flow and worked examples of an empty plan, a cross-module change and an unresolved dependency. Explain how a new agent can reproduce the result with the CLI.

### Final installation report

Use one row per component, including optional and unavailable components. Mark a capability fully operational only after demonstrating its intended workflow.

| Component | Version | Installed | Configured | Discoverable | Integrated | Tested | Operational | Evidence and limitations |
|---|---|---|---|---|---|---|---|---|
| Component name | Exact version | Status | Status | Status | Status | Status | Status | Command, result and remaining constraint |

Summarize the original environment, changes and preserved configuration. List added dependencies and licences, created and modified files, deterministic helpers, skills, gate results, tested platforms and harnesses, known failures, unresolved risks and any manual steps. Give exact everyday commands and rollback instructions. State which policies are advisory and which are enforced.

Finish by explaining how a new agent can identify a changed artifact's consumers, predict affected behaviours, justify included and excluded checks, recognize gaps in evidence and return design decisions to the architect. Leave setup changes uncommitted for review.
