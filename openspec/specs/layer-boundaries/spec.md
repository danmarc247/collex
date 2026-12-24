# layer-boundaries Specification

## Purpose

Which part of the code may use which, as checked by the tools on every push.

## Requirements

### Requirement: Pure Simulation Layer Boundary
`src/sim/` SHALL remain a pure deterministic simulation layer with zero imports from `three`, DOM or browser-only packages, `src/engine/`, or `src/game/`, and SHALL contain no `Math.random()`, `Date.now()`, or `performance.now()` calls.

#### Scenario: Simulation rejects three, engine, game, and browser globals
- **GIVEN** the static dependency graph and source scan of `src/sim/`
- **WHEN** `npm run architecture:check` and `sim-purity.test.ts` execute
- **THEN** zero imports target `three`, `src/engine/`, `src/game/`, or browser-only packages
- **AND** zero `Math.random()`, `Date.now()`, `performance.now()`, or DOM global accesses exist in `src/sim/`

### Requirement: Engine Infrastructure Layer Boundary
`src/engine/` SHALL encapsulate renderer, audio, input, asset loaders, and adapters with zero imports from `src/game/`, and SHALL NOT import simulation mutation entry points (`createSim`, `destroySim`, `step`, `deployToSector`) or write ECS traits.

#### Scenario: Engine never imports game modules or sim mutators
- **GIVEN** all source files under `src/engine/`
- **WHEN** dependency-cruiser and OPA architecture rules evaluate `src/engine/`
- **THEN** zero imports resolve to `src/game/`
- **AND** zero imports target `src/sim/create`, `src/sim/step`, or simulation mutation functions

### Requirement: Read-Only 3D View Layer Boundary
`src/game/view/` SHALL draw the simulation state as a read-only observer. It SHALL import neither `src/game/hud/` nor `src/game/story/` and SHALL NOT step or change the simulation.

#### Scenario: View layer has zero HUD imports and zero sim mutations
- **GIVEN** all source files under `src/game/view/`
- **WHEN** dependency-cruiser and architecture boundary tests inspect `src/game/view/`
- **THEN** zero imports resolve to `src/game/hud/` or `src/game/story/`
- **AND** zero simulation mutation entry points or ECS writes exist in `src/game/view/`

### Requirement: Isolated HTML/CSS HUD Layer Boundary
`src/game/hud/` SHALL NOT import `src/game/story/`, SHALL import `three` only in the folder of the 3D figure, and SHALL import `src/game/view/` only in the listed files: the 3D figure, the boss name, the map art and the debug menu. `src/game/story/` SHALL import neither the HUD nor the view.

#### Scenario: A new crossing between HUD, view and story is rejected
- **WHEN** a HUD file outside the list imports the view, a HUD file imports the story, the view imports the story, or the story imports the HUD or the view
- **THEN** dependency-cruiser and the import scan both name the crossing
- **AND** the listed files may still read view data

#### Scenario: Three imports in HUD are restricted to isolated preview adapter
- **GIVEN** all source files under `src/game/hud/` excluding the designated 3D preview adapter
- **WHEN** dependency-cruiser checks `three` imports from `src/game/hud/`
- **THEN** zero non-adapter HUD files import `three/webgpu`, `three/tsl`, or `three/addons/*`

### Requirement: One place composes the game
`src/game/game.ts` SHALL put simulation, engine, views, HUD, audio and story together. Only the session in `src/game/contracts/simTransport.ts` SHALL step the simulation or run its commands.

#### Scenario: Only the session steps the simulation
- **WHEN** the import scan reads every file under `src/game/`
- **THEN** no file except `src/game/contracts/simTransport.ts` imports `src/sim/step.ts` or `src/sim/commands.ts`
- **AND** two sessions with the same seed, actions and commands reach the same state

### Requirement: The rule sets agree
`.dependency-cruiser.cjs`, `engineering/policies/architecture.rego` and the import scan SHALL hold the same layer borders without exceptions for single violations.

#### Scenario: Dependency-cruiser and OPA policies agree with zero violations
- **WHEN** `npm run architecture:check` and `npm run policy:test` execute
- **THEN** both pass with zero violations and all OPA policy unit tests succeed
