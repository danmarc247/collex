# Capability: Layer Boundaries

## ADDED Requirements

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
`src/game/view/` SHALL project ECS and simulation state into WebGPU/TSL visuals as a read-only observer with zero imports from `src/game/hud/` and zero simulation mutations (`step`, `createSim`, `deployToSector`, or ECS trait writes).

#### Scenario: View layer has zero HUD imports and zero sim mutations
- **GIVEN** all source files under `src/game/view/`
- **WHEN** dependency-cruiser and architecture boundary tests inspect `src/game/view/`
- **THEN** zero imports resolve to `src/game/hud/`
- **AND** zero simulation mutation entry points or ECS writes exist in `src/game/view/`

### Requirement: Isolated HTML/CSS HUD Layer Boundary
`src/game/hud/` SHALL render HTML/CSS from Zustand `HudState` and emit `HudIntents` only, with zero direct `src/sim/`, `src/game/view/`, or `src/game/story/` imports and zero `three` imports outside an isolated 3D preview adapter.

#### Scenario: HUD has zero direct sim, view, or story imports
- **GIVEN** all source files under `src/game/hud/`
- **WHEN** dependency-cruiser and OPA architecture rules inspect `src/game/hud/`
- **THEN** zero imports resolve to `src/sim/`, `src/game/view/`, or `src/game/story/`

#### Scenario: Three imports in HUD are restricted to isolated preview adapter
- **GIVEN** all source files under `src/game/hud/` excluding the designated 3D preview adapter
- **WHEN** dependency-cruiser checks `three` imports from `src/game/hud/`
- **THEN** zero non-adapter HUD files import `three/webgpu`, `three/tsl`, or `three/addons/*`

### Requirement: Thin Game Composition Root
`src/game/game.ts` SHALL act as the thin composition root wiring simulation stepping, views, HUD store sync (`hudSync`), audio, and story modules while routing `HudIntents` and input actions strictly through `Command[]` and `Actions`.

#### Scenario: Composition root wires all five layers unidirectionally
- **GIVEN** `src/game/game.ts` and `src/game/hudSync.ts`
- **WHEN** `createGame()` initializes and advances the game loop
- **THEN** `game.ts` connects `src/sim/`, `src/engine/`, `src/game/view/`, `src/game/hud/`, and `src/game/story/` with zero reverse layer edges

### Requirement: Explicit Barrel Facades and No Deep Cross-Subsystem Imports
Every subsystem under `src/sim/`, `src/engine/`, `src/game/view/`, `src/game/hud/`, `src/game/story/`, and `src/game/contracts/` SHALL expose an `index.ts` barrel facade, and cross-subsystem imports SHALL target `index.ts` rather than deep internal files.

#### Scenario: Every subsystem exposes an index barrel facade
- **GIVEN** the declared subsystems across `src/sim/`, `src/engine/`, and `src/game/`
- **WHEN** the barrel completeness test inspects the filesystem
- **THEN** every declared subsystem contains an `index.ts` barrel exporting its public surface

#### Scenario: Cross-subsystem deep internal imports fail architecture check
- **GIVEN** any source module importing across subsystem boundaries
- **WHEN** `npm run architecture:check` runs `.dependency-cruiser.cjs`
- **THEN** zero cross-subsystem imports bypass the target subsystem `index.ts` barrel

### Requirement: Executable Zero-Violation Policy and CI Gates
`.dependency-cruiser.cjs`, `engineering/policies/architecture.rego`, and `tests/unit/architecture/boundaries.test.ts` SHALL encode identical 5-layer and barrel rules with zero allowlisted layer exceptions and gate `npm run verify`.

#### Scenario: Dependency-cruiser and OPA policies agree with zero violations
- **GIVEN** the updated `.dependency-cruiser.cjs` and `engineering/policies/architecture.rego`
- **WHEN** `npm run architecture:check` and `npm run policy:test` execute
- **THEN** both pass with zero violations and all OPA policy unit tests succeed

#### Scenario: Full verification gate passes after layer boundary enforcement
- **GIVEN** the completed 5-layer refactoring and barrel facades
- **WHEN** `npm run verify` runs end-to-end
- **THEN** typecheck, lint, architecture check, unit tests, browser tests, build, e2e, openspec validate, and spec trace all pass
