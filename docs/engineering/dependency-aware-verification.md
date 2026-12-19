# Dependency-Aware Verification Architecture & Operations Guide

- **Status:** Architecture & Operations Reference (`dependency-aware-engineering`)
- **Related Docs:** [`INTENTION.md`](../../INTENTION.md), [`AGENTS.md`](../../AGENTS.md), [`ARCHITECTURE.md`](../../ARCHITECTURE.md), [`docs/engineering/architecture.md`](./architecture.md), [`docs/engineering/quality-gates.md`](./quality-gates.md), [`docs/engineering/domain-dependency-experiment.md`](./domain-dependency-experiment.md)
- **OpenSpec Change:** [`openspec/changes/dependency-aware-engineering/`](../../openspec/changes/dependency-aware-engineering/proposal.md)

## 1. Purpose

Collex pairs deterministic simulation with multi-agent development. Previously, verification was binary: either an agent guessed a partial test subset by hand, or it ran the entire `npm run verify` chain regardless of whether a change edited [`INTENTION.md`](../../INTENTION.md) or `src/sim/tuning.ts`.

Dependency-aware verification combines **static import analysis**, **logical project graphs**, **observed runtime test dependencies**, **OpenSpec traceability**, and **OPA Rego v1 policy evaluation** so agents and CI can compute proportional verification plans while failing closed on uncertainty and preserving `npm run verify` untouched.

---

## 2. Ownership Boundaries

Each tool owns exactly one concern with zero competing backlogs or duplicate execution authorities (extending [`docs/engineering/architecture.md`](./architecture.md)):

| Tool / Component | Authoritative Ownership | Explicit Non-Goals |
|---|---|---|
| **OpenSpec** (`@fission-ai/openspec@2.4.1`) | Behavior specifications, requirements, acceptance scenarios, traceability (`openspec/**/verification.md`) | Does not compute import graphs or execute tests |
| **Beads + Dolt** (`@beads/bd@1.4.0`) | Work queue, task dependencies, atomic claims, execution state, versioned project memory (`.beads/`) | Does not replace OpenSpec requirements or CI policy |
| **Superpowers** | Engineering discipline (TDD, systematic debugging, review, verification before completion) | Does not replace repository gates or policy schemas |
| **`dependency-cruiser`** (`18.9.1`) | Source-level static import graph, boundary enforcement, reverse importers across `src/`, `tests/`, `scripts/` | Does not evaluate runtime ECS/event coupling or cache task outputs |
| **Nx** (`nx@24.1.1` core, planned devDependency) | Logical project boundaries, task graph, local computation cache (`.nx/cache`), machine-readable affected projects | Zero source file moves, zero Nx Cloud, zero `@nx/eslint` or `@nx/js` |
| **Vitest** (`5.1.2`) | Node unit/property test execution and observed runtime module loads (`experimental.recordDependencies`) | Does not cover Playwright E2E, browser pools reliably, or unexecuted branches |
| **OPA** (`v1.23.3`, Apache-2.0) | Pure declarative verification, architecture, and dependency policies (`engineering/policies/*.rego`) | Never executes shell commands or reads network/ambient state |
| **Deterministic Executor** (`scripts/impact-plan.ts`) | Collects Git diff + tool facts, invokes `opa eval`, validates JSON against schemas, executes fixed registry commands | Never runs arbitrary command strings emitted by policy data |

---

## 3. Dependency Graph Types

No single graph captures every coupling mechanism in Collex (see [`domain-dependency-experiment.md`](./domain-dependency-experiment.md)):

1. **Static Import Graph (`dependency-cruiser`):** Directed module-to-module edges parsed via TypeScript pre-compilation settings (`tsPreCompilationDeps: true` in [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs#L51)). Distinguishes runtime vs. type-only imports, circular dependencies, and layer rule violations (`sim-no-three`, `sim-no-engine-or-game`, `engine-no-game`, `no-webgl-legacy-three-root`, `no-dev-deps-in-src`).
2. **Logical Project & Task Graph (Nx):** Coarse-grained edges declared via [`nx.json`](../../nx.json) and targeted `project.json` files without moving source files:
   - `sim` (`src/sim`)
   - `engine` (`src/engine` -> `implicitDependencies: ["sim"]`)
   - `hud` (`src/game/hud` -> `implicitDependencies: ["sim", "engine"]`)
   - `story` (`story`, `src/game/story`)
   - `assets` (`public/assets` / asset pipeline)
   - `game` (`src/game` -> `implicitDependencies: ["sim", "engine", "hud", "story", "assets"]`)
   - `engineering` (`engineering`, `scripts`, `.agents/skills`, `openspec`)
   - `tests-unit` (`tests/unit` -> `implicitDependencies: ["sim", "engine", "game", "hud", "story", "engineering"]`)
   - `tests-browser` (`tests/browser` -> `implicitDependencies: ["engine", "game", "hud", "assets"]`)
   - `tests-e2e` (`tests/e2e` -> `implicitDependencies: ["game", "hud", "story", "assets"]`)
3. **Observed Runtime Test Graph (Vitest):** Enabled via `experimental.recordDependencies: true` in [`vitest.config.ts`](../../vitest.config.ts). When `cache` is active, Vitest `5.1.2` records modules actually loaded per test file into `<cacheDir>/dependencies.json` and powers `RecordedModulesResolver` for `vitest related` / `--changed`.
4. **Behavioral Traceability Graph (OpenSpec):** Scenario-to-verification mappings in `openspec/changes/<change>/verification.md`, validated by [`scripts/spec-trace-check.ts`](../../scripts/spec-trace-check.ts).
5. **Implicit Semantic / State Coupling (Domain Graph):** Shared Koota ECS traits (e.g., `Run.friction`), `SimEvent` discriminated unions, Ink variable mirrors (`story/globals.ink`), and CSS/DOM selectors. Not directly visible to static import graphs; bridged via OpenSpec scenarios, targeted unit/e2e tests, and agent domain analysis.

---

## 4. Decision Flow

```mermaid
flowchart TD
  diff["Git diff or --files list"] --> col["Collector: scripts/impact-plan.ts"]
  dc["dependency-cruiser JSON<br/>(direct, transitive, reverse importers)"] --> col
  nx["Nx affected JSON<br/>(nx show projects --affected --json)"] --> col
  vt["Vitest runtime map<br/>(<cacheDir>/dependencies.json)"] --> col
  os["OpenSpec traceability<br/>(openspec + spec-trace-check.ts)"] --> col

  col -->|"Validates against<br/>impact-input.schema.json"| opa["OPA eval (Rego v1)<br/>engineering/policies/*.rego"]
  opa -->|"Validates against<br/>verification-plan.schema.json"| gate{"Unresolved deps or<br/>stale/missing tool?"}

  gate -->|"No (confident)"| plan["Proportional verification-plan.json<br/>(required_checks, excluded_checks, reasons)"]
  gate -->|"Yes (uncertain)"| fallback["Safe fallback plan<br/>(unresolved_dependencies populated,<br/>broader/full checks selected)"]

  plan --> reg["Controlled Command Registry<br/>(fixed ID -> command map in impact-plan.ts)"]
  fallback --> reg
  reg -->|"Unknown check ID"| fail["Fail closed (non-zero exit,<br/>no shell spawned)"]
  reg -->|"All IDs registered"| run["Execute approved checks"]
```

---

## 5. Installation & Side-by-Side Tooling Setup

### 5.1 TypeScript `7.1.2` (`tsgo`) + Nx `24.1.1` Compatibility

Collex pins `"typescript": "7.1.2"` in [`package.json`](../../package.json#L51) (`tsc --noEmit` runs TypeScript 7's native `tsgo` compiler). `nx@24.1.1` declares `typescript: "^5.8.0 || ^6.0.0"` as an **optional** peer dependency (`peerDependenciesMeta.typescript.optional = true`).

To keep `typescript@7.1.2` untouched without `--force`, `--legacy-peer-deps`, or compiler downgrades:

1. **Install minimal core `nx@24.1.1` only** as a `devDependency` (once approved by the owner).
2. **Do not install `@nx/js` or `@nx/vitest`:** `@nx/js` enforces stricter TypeScript `^5.8 || ^6.0` peer expectations, and `@nx/vitest` pulls `@nx/eslint` (Collex uses Biome [`biome check`](../../package.json#L14)).
3. **Define explicit `project.json` targets instead of Nx inference plugins:** Every logical project uses explicit command targets (`npm run typecheck`, `npx biome check ...`, `npm test`, etc.), so Nx orchestrates caching and affected analysis without invoking a TS 5/6 plugin compiler inside Nx.
4. **Contingency if npm emits a peer conflict:** Isolate any TypeScript-6-dependent analyzer in an auxiliary sub-directory/workspace rather than modifying the root `typescript@7.1.2` dependency, or halt and report to the owner before altering lockfiles.

### 5.2 Checksum-Verified OPA `v1.23.3` Setup

[`scripts/install-opa.mjs`](../../scripts/install-opa.mjs) installs pinned **OPA `v1.23.3`** (Apache-2.0) into `.tools/bin/opa` (gitignored; zero root, Docker, or background server required):

- **Platform matrix:** `opa_darwin_arm64_static`, `opa_darwin_amd64`, `opa_linux_amd64_static`, `opa_linux_arm64_static`.
- **Integrity check:** Fetches both the binary and its official `.sha256` file from GitHub releases (`open-policy-agent/opa`), verifies the 64-hex SHA-256 digest before writing `.tools/bin/opa` (`chmod 0o755`), and prints `opa version`.
- **Re-runs:** Idempotent—if `.tools/bin/opa version` already reports `1.23.3`, it exits cleanly without downloading.

### 5.3 Logical Nx Configuration

[`nx.json`](../../nx.json) enforces local-only operation:

- `"neverConnectToCloud": true` (zero Nx Cloud, zero telemetry)
- `"cacheDirectory": ".nx/cache"`
- `"defaultBase": "main"` (matches Collex's trunk-based `main` workflow in [`AGENTS.md`](../../AGENTS.md#L58))

---

## 6. Local & CI Observation-Mode Execution

### 6.1 Inspect a decision

Run `npm run --silent impact -- --files src/game/view/actors/heroModels.ts --json`.
The JSON contains `input_summary`, the full `input` validated against the impact schema and the validated `plan`.
Follow `static_dependency_paths` from the importing test to its input. Look for
`tests/unit/actors/heroModels.test.ts` in the reverse graph. The matching Vitest record
is separate evidence and depends on prior local execution. Either source can select
`unit_tests`. The executor runs that whole suite. Nx projects provide additional context.

The collector reads local Vitest v2 cache files, checks coverage of the configured Node
test glob and compares each recording timestamp with its test, loaded modules,
Vitest configuration, TypeScript configuration and lockfile. Missing files and future
timestamps count as stale. A partial, corrupt or missing cache widens executable
verification. Prose and spec edits can be planned without a warm game cache. Known
consumers still apply. Modification times cannot prove content identity across checkouts.
The planner reports missing base evidence for deletions and renames until a historical
graph is available. Review `unresolved_dependencies` before accepting a recommendation.

Run `node_modules/.bin/vitest run tests/unit/workflow/impactPlan.test.ts` to exercise the
[fixture](../../engineering/fixtures/impact.json) in a temporary workspace.
The test separates a runtime-only dependency from an indirect static import and
checks the policy response to stale, cold and malformed evidence.

### Commands

| Command | Purpose | Mutates Repo? |
|---|---|---|
| `npm run impact -- --files <paths> --json` | Print validated facts and decision without executing checks | No |
| `npm run verify:plan` | Print JSON verification plan for current Git diff | No |
| `npm run verify:affected` | Execute only OPA-approved checks via the controlled command registry | No (runs checks) |
| `npm run verify:full` / `npm run verify` | Authoritative full verification chain (preserved unchanged) | No |
| `npm run policy:check` | Check Rego syntax and compilation | No |
| `npm run policy:test` | Run `.tools/bin/opa test engineering/policies -v` | No |
| `npm run architecture:graph` | Emit `dependency-cruiser` graph (`--output-type dot` / JSON) | No |
| `npm run architecture:affected` | Report boundary violations across source, tests and scripts | No |

### 6.2 CI Observation Mode (`.github/workflows/ci.yml`)

CI checks out full history and records a prediction before running the verification commands.
Pull requests compare the tested merge revision with the event base SHA. Pushes use the previous
tip. The advisory predictor never determines which mandatory commands run. An unavailable
base, prediction failure or revision mismatch invalidates the comparison.

The job summary and 14-day artifact include the revision, input fingerprint, decision, wall
times, missed failing gates, extra passing gates and requested checks without observations.
Review those discrepancies for pre-existing failures and flakes. An extra pass alone cannot
establish wasted work. Browser and E2E observations remain advisory. The original gates
remain blocking. The workflow currently runs npm commands directly, so it has no Nx task
cache hits to measure.

## 7. Cache invalidation and ordering

Inspect `input.nx_tasks` in the planner JSON. Nx explains touched targets, input patterns
and upstream tasks without executing the targets. For example, try
`node_modules/.bin/nx affected -t build story-build --files=story/collex.ink --explain=stdout`.

Workspace type checking and architecture checks each live on the engineering project.
Local lint targets cover their project and `engineering:lint-all` checks the whole workspace.
Run `node_modules/.bin/nx run engineering:typecheck` twice to observe cache reuse.
Compiler inputs include source, tests, scripts, root configurations and toolchain files.

The e2e target requires the production build, which requires story compilation. Asset conversion
remains explicit because it requires local raw downloads and writes tracked outputs. Build
consumes the optimized public tree and generated manifest. Build caching stays disabled
because snapshot builds read live Dolt state and may write public/dev/devdata.json. Unit,
browser, E2E, trace, asset and OPA targets also run uncached because of live fixtures,
external binaries, browser state or side effects. Nx still records their file inputs.

## 8. Agent Integration & Controlled Command Registry

### 8.1 Pre-Edit & Post-Edit Agent Workflow

1. **Before editing:** Run `npm run impact -- --files <planned-files> --json` (alongside `analyze-impact` skill checks) to inspect `affected_projects`, `reverse_importers`, `unresolved_dependencies`, and `required_human_decisions` (for example, look/feel sign-off or `package.json` additions per [`AGENTS.md`](../../AGENTS.md)).
2. **During editing:** Follow TDD (`test-driven-development`), keep `tasks.md` and Beads (`npx bd update <id> --claim`) current.
3. **Before completion:** Run `npm run verify:affected` for fast iteration, and run full `npm run verify` on integrated work before committing on `main`. Update `openspec/changes/<change>/verification.md` and verify with `npm run spec:trace`.

### 8.2 Controlled Command Execution Registry

The collector uses Zod to load both JSON schemas. It validates the facts before
calling OPA and checks the decision before resolving any commands. The executor
accepts only registered IDs with fixed arguments. Contradictory selections,
malformed JSON and unknown check IDs stop execution.

## 9. Policy authoring

Use the Rego tests for isolated policy rules and the workflow fixture for the
collector-to-policy contract. Check both inclusion and exclusion. For example,
`README.md`, `INTENTION.md` and `INSTALL-TOOLCHAIN.md` can produce zero checks
when no consumer is found. Unclassified files or missing evidence should produce
an explicit reason and a broader plan. The exact fallback depends on the missing source.

---

## 10. Advisory vs. Enforced Controls

| Control | Mode | Behavior on Failure / Trigger |
|---|---|---|
| `npm run verify` (`typecheck`, `lint`, `architecture:check`, `test`, `test:browser`, `build`, `e2e`, `openspec validate --all`, `spec:trace`) | **Enforced** | Blocks completion and commits (`AGENTS.md` Workflow step 4) |
| `tests/unit/architecture/boundaries.test.ts` & `sim-purity.test.ts` | **Enforced** | Fails `npm test` on layer violations, bare `three`, non-adapter third-party imports, or `Math.random`/`Date.now` in `src/sim` |
| `.dependency-cruiser.cjs` `error` rules (`sim-no-three`, `sim-no-engine-or-game`, `engine-no-game`, `no-webgl-legacy-three-root`, `no-dev-deps-in-src`) | **Enforced** | Fails `npm run architecture:check` (exit non-zero) |
| Controlled command registry (`scripts/impact-plan.ts`) | **Enforced (Fail-Closed)** | Exits non-zero on unknown check ID or invalid JSON schema |
| `npm run policy:test` (`opa test`) | **Enforced** (once policies land) | Fails on broken Rego policy assertions |
| `.dependency-cruiser.cjs` `no-circular` | **Advisory (`warn`)** | Reports folder/file cycles without failing `architecture:check` while tracked gaps (`Collex-1mh`, `Collex-4y4`) are resolved |
| CI observation-mode `verification-plan.json` | **Advisory (Observation)** | Logs proportional plan alongside mandatory CI gates; never skips required CI checks |
| Agent domain reasoning & hypotheses | **Advisory** | Guides targeted test writing and owner review; must be backed by deterministic tests or playtest sign-off |

---

## 11. Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| **Vitest `dependencies.json` missing / cold cache** | First run, `cache: false`, or `experimental.recordDependencies` not yet executed | Run `npm test` once with cache enabled (`vitest` writes `<cacheDir>/dependencies.json`); until present, OPA treats Vitest runtime coverage as stale and falls back safely. |
| **Nx `affected` reports everything or wrong diff** | Shallow Git clone in CI (`fetch-depth: 1`), stale `.nx/cache`, or `defaultBase` mismatch | Ensure CI checkout has `main` history (`fetch-depth: 0` or base SHA), check `nx.json` `defaultBase: "main"`, or run `npx nx reset` to clear `.nx/cache`. |
| **`.tools/bin/opa` missing or SHA-256 mismatch** | Offline environment, proxy altering GitHub release asset, or stale binary | Re-run `node scripts/install-opa.mjs` with network access to `github.com/open-policy-agent/opa/releases`; never bypass SHA-256 verification. |
| **`npm install` warns on `nx` vs `typescript@7.1.2` peer** | Installing `@nx/js` or another plugin instead of core `nx@24.1.1` | Keep only core `nx@24.1.1` (where `typescript` peer is optional); never downgrade `typescript@7.1.2` or pass `--force`/`--legacy-peer-deps`. |
| **OPA plan unexpectedly escalates to full verify** | Unrecognized file extension, dynamic `import()`, or missing tool JSON in `impact-input.json` | Inspect `unresolved_dependencies` in `--json` output; regenerate `dependency-cruiser` / Vitest inputs or add explicit file classification rules + tests in `engineering/policies/`. |
| **Registry rejects check ID (`unknown check identifier`)** | Policy emitted a check ID not defined in `scripts/impact-plan.ts` | Align the check ID string between `engineering/policies/verification.rego`, `verification-plan.schema.json`, and `scripts/impact-plan.ts`'s fixed registry. |

---

## 12. Known Limitations

1. **Implicit ECS & Event Coupling:** `dependency-cruiser` and Nx cannot trace runtime state flows through Koota ECS traits (`Run.friction`), `SimEvent` discriminated unions, or `story/globals.ink` variable mirrors.
2. **Barrel Amplification:** Files exporting many unrelated constants (such as [`src/sim/tuning.ts`](../../src/sim/tuning.ts)) cause static file-level import analysis to over-approximate downstream impact across views and AI modules.
3. **Vitest Recording Scope:** `experimental.recordDependencies` tracks Node unit tests only—not Chromium browser tests (`vitest.browser.config.ts`), Playwright E2E tests (`playwright.config.ts`), or conditional dynamic `import()` branches not hit during test execution.
4. **No GPU on CI Runners:** CI software rendering (`?forceWebGL=1` / SwiftShader) cannot verify real WebGPU rendering, shader visual fidelity, or `GAME.md` hardware frame budgets; look/feel sign-off remains a human gate on real GPU hardware (`AGENTS.md`).
5. **Coarse Nx Project Granularity:** Logical `project.json` boundaries group subsystems without splitting directories; editing one file in `src/sim/` marks the entire `sim` project affected at the Nx layer.

---

## 13. Rollback Procedure

Because `dependency-aware-engineering` introduces zero production runtime dependencies and moves zero source files, rollback is clean and non-destructive:

1. Remove [`nx.json`](../../nx.json) and logical `project.json` files (`src/sim/project.json`, `src/engine/project.json`, `src/game/project.json`, `src/game/hud/project.json`, `story/project.json`, `public/assets/project.json`, `engineering/project.json`, `tests/unit/project.json`, `tests/browser/project.json`, `tests/e2e/project.json`), plus `.nx/` cache directory if present.
2. Remove `engineering/` (policies, schemas, `project.json`), `scripts/install-opa.mjs`, `scripts/impact-plan.ts`, and `.tools/bin/opa`.
3. Remove `experimental.recordDependencies` from [`vitest.config.ts`](../../vitest.config.ts) and the added `impact`, `verify:plan`, `verify:affected`, `verify:full`, `policy:check`, `policy:test`, `architecture:affected` entries from [`package.json`](../../package.json) (keeping `npm run verify` and `npm run architecture:check` intact).
4. Uninstall `nx` from `devDependencies` (`npm uninstall nx`) if installed, and remove any observation-mode step from [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml).
5. Confirm `npm run verify` passes cleanly (`typecheck`, `lint`, `architecture:check`, `test`, `test:browser`, `build`, `e2e`, `openspec validate --all`, `spec:trace`).
