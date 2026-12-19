## ADDED Requirements

### Requirement: Executable Policy-Driven Verification Planning
Verification selection SHALL be computed by OPA Rego v1 policies (`engineering/policies/verification.rego`) from structured dependency evidence (`engineering/schemas/impact-input.schema.json`) and emitted as schema-validated JSON (`engineering/schemas/verification-plan.schema.json`) naming required checks, excluded checks, reasons, evidence, unresolved dependencies, required human decisions, policy version, freshness, and execution permission.

#### Scenario: Pure prose documentation changes require zero game tests
- **WHEN** only `INTENTION.md` (or `README.md` with no tooling consumer) is changed
- **THEN** `npm run impact -- --files INTENTION.md --json` returns `required_checks: []` (or docs-only checks) with `permitted: true` and explicit exclusion reasons for game test suites.

#### Scenario: Markdown consumed by specs or skills triggers engineering checks
- **WHEN** an OpenSpec file under `openspec/` or `AGENTS.md` / `.agents/skills/**` is changed
- **THEN** the policy selects specification validation / engineering consistency checks rather than treating `.md` as inert prose.

#### Scenario: Policy, simulation, HUD, renderer, story, asset, lockfile, and compiler changes select proportional checks
- **WHEN** changes touch `engineering/policies/*.rego`, `src/sim/**`, `src/game/hud/*.css`, `src/game/view/**`, `story/*.ink`, `src/engine/assets/manifest.ts`, `package-lock.json`, or `tsconfig.json`
- **THEN** OPA selects the matching policy, simulation, browser/visual, story compilation, asset, compatibility, or full compilation checks with supporting dependency evidence.

#### Scenario: Unknown dependency or stale/incomplete analysis falls back safely
- **WHEN** a changed file has unresolved dependencies or an analysis tool is unavailable/stale
- **THEN** OPA records explicit uncertainty in `unresolved_dependencies` and selects safe fallback verification rather than silently returning an empty plan.

### Requirement: Controlled Command Execution Registry
The verification executor SHALL map policy-approved check identifiers to a fixed local command registry and SHALL NEVER execute arbitrary shell commands supplied in policy data.

#### Scenario: Unregistered check identifier is rejected
- **WHEN** a verification plan contains an unknown check identifier
- **THEN** `scripts/impact-plan.ts` fails closed with a non-zero exit code without spawning a shell command.

### Requirement: Domain Dependency Experiment on `RATING.stillSteps`
The engineering documentation SHALL document a reproducible comparative impact analysis for changing `RATING.stillSteps` across static imports, Nx affected, Vitest recorded dependencies, OpenSpec traceability, and agent domain reasoning without modifying gameplay.

#### Scenario: Experiment report separates confirmed dependencies from hypotheses
- **WHEN** an agent inspects `docs/engineering/domain-dependency-experiment.md`
- **THEN** all 5 analysis mechanisms are compared against `RATING.stillSteps` -> `Run.friction` -> elite promotion -> Tier 6 loot -> HUD/audio/save impact.
