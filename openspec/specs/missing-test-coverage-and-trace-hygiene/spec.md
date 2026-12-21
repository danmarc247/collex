# missing-test-coverage-and-trace-hygiene Specification

## Purpose

TBD - created by archiving change missing-test-coverage-and-trace-hygiene. Update Purpose after archive.

## Requirements

### Requirement: Dedicated unit tests for untested core sim, audio, and hub modules
`src/sim/systems/projectiles.ts`, `src/sim/debugSandbox.ts`, `src/engine/audio/musicPlayer.ts`, and `src/sim/level/hubs/{hub_bleach,hub_collapse}.ts` SHALL each have dedicated passing unit tests under `tests/unit/`.

#### Scenario: Newly added core unit tests pass deterministically
- **WHEN** `npx vitest run tests/unit/sim/projectiles.test.ts tests/unit/sim/debugSandbox.test.ts tests/unit/audio/musicPlayer.test.ts tests/unit/level/hubs45.test.ts` runs
- **THEN** all 4 test files pass with 0 failures

### Requirement: Zero new traceability regressions against baseline
`node scripts/spec-trace-check.ts --all --baseline` SHALL exit 0 with `newRegressions: []` after archiving completed OpenSpecs and fixing broken verification rows.

#### Scenario: Baseline trace check exits 0 with zero new regressions
- **WHEN** `node scripts/spec-trace-check.ts --all --baseline` runs
- **THEN** it exits 0 with `newRegressions.length === 0`
