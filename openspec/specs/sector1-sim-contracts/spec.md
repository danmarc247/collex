# sector1-sim-contracts Specification

## Purpose

State, actions and events that the simulation offers to the rest of the game.

## Requirements

### Requirement: Player state per world
The simulation SHALL keep the state of ailments, skill slots, passive skills and hub services per world. Returning to the hub and respawning SHALL clear ailments and the temporary state of passives and SHALL keep the assigned skill slots.

#### Scenario: Reset on return and respawn
- **WHEN** a player with an active ailment, a running passive effect and assigned skills returns to the hub or respawns
- **THEN** no ailment and no temporary passive effect remains, and the skill slots are as they were

### Requirement: Action Contracts
The simulation SHALL support action intents for `skill1` through `skill4`, `assign_skill`, `swap_skill_slots`, `toggle_lock`, `stash_deposit`, `stash_withdraw`, `loadout_save`, `loadout_apply`, `quick_prep`, `proving_mode`, `proving_trial`, and `apply_ailment`.

#### Scenario: Process skill and inventory actions
- **WHEN** action intents such as `skill1` or `stash_deposit` are passed into `step()`
- **THEN** the simulation updates the matching state

### Requirement: Typed events
The simulation SHALL emit typed events for ailments (`ailmentBuildup`, `ailmentApply`, `ailmentTick`, `ailmentExpire`, `ailmentCleanse`), skills (`skillCast`, `skillHit`, `skillReady`), passives (`passiveProc`), training targets (`provingTelemetry`), chassis trials (`trial`), rarity (`rarityUnlock`) and each left or right `step`.

#### Scenario: Emit simulation events
- **WHEN** ailments tick, skills cast or hit, or passives fire during a simulation step
- **THEN** the matching typed events are in the event list of that step

### Requirement: Deterministic Step Execution
The simulation SHALL enforce strict fixed-step (`1/60 s`) execution order in `src/sim/step.ts` without relying on frame deltas or non-deterministic random calls.

#### Scenario: Fixed step execution order
- **WHEN** `step()` is called with a fixed time step of `1/60`
- **THEN** input processing, ailment updates, skill cooldowns, and system logic run in deterministic sequence

### Requirement: Backward-Compatible Save Migration
The simulation save migration SHALL provide backward-compatible Zod defaults for `locked`, `grantedSkills`, `stash`, `loadouts`, `weaponRack`, `hubBounties`, and `telemetryWall`.

#### Scenario: Load legacy save data
- **WHEN** save data missing newly added fields is loaded through `src/sim/save.ts`
- **THEN** Zod parses the data successfully by supplying default fallback values for the missing fields

### Requirement: State isolation
The simulation SHALL isolate its state so that rendering and UI stores never mutate simulation state directly.

#### Scenario: Simulation purity
- **WHEN** simulation steps execute
- **THEN** no DOM elements or Three.js objects are referenced or modified within `src/sim/`

### Requirement: Loadout Management
The simulation SHALL allow saving and applying skill loadouts through specific action commands.

#### Scenario: Save and apply loadouts
- **WHEN** `loadout_save` and `loadout_apply` actions are processed
- **THEN** active skill slots update to match the designated loadout configuration
