# bugfix-opa-timeout-and-gpu-cache-disposal Specification

## Purpose

TBD - created by archiving change bugfix-opa-timeout-and-gpu-cache-disposal. Update Purpose after archive.

## Requirements

### Requirement: Bounded timeout on all OPA CLI invocations
All `execFileSync` calls invoking `.tools/bin/opa` (`scripts/impact-plan.ts`, `scripts/evidence-reconcile.ts`, `scripts/prediction-observatory.ts`) SHALL specify a bounded `timeout` (`<= 15_000 ms`) so Vitest workers cannot hang indefinitely.

#### Scenario: OPA evaluation times out cleanly instead of hanging Vitest
- **WHEN** `evaluateVerificationPlan` invokes OPA with a configured timeout
- **THEN** the subprocess call carries a bounded `timeout` option and rejects cleanly on timeout

### Requirement: Shared weapon and hub NPC GPU caches are disposed on actor teardown
`Actors.dispose()` in `src/game/view/actors/index.ts` SHALL invoke `disposeSharedWeaponCache()` and `disposeSharedHubNpcCache()` alongside existing shared cache teardown.

#### Scenario: Actor teardown disposes shared weapon and hub NPC caches with zero GPU leaks
- **WHEN** `Actors.dispose()` executes in Chromium browser tests
- **THEN** shared weapon and hub NPC geometries/materials are disposed and `renderer.info.memory` returns to baseline

### Requirement: Current health scales when max health increases via retention
Increasing max health via retention SHALL increase current health consistently with `tests/unit/rulebook/damage-model.test.ts`.

#### Scenario: Health rises with retention updates current health to 120
- **WHEN** retention raises max health from 100 to 120
- **THEN** `tests/unit/rulebook/damage-model.test.ts` passes as a normal `test` (not `test.fails`)
