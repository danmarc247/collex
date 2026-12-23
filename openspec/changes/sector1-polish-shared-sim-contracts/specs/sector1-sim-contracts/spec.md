# sector1-sim-contracts Specification

## ADDED Requirements

### Requirement: ECS Traits
The simulation SHALL define ECS traits for `Ailments`, `SkillLoadout`, `PassiveSkills`, and `HubServices` attached on player creation and reset deterministically on hub return or respawn.

#### Scenario: Attach and reset traits
- **WHEN** the player entity is created and later respawns or returns to the hub
- **THEN** all trait states for ailments, skill loadouts, passive skills, and hub services are initialized or reset deterministically

### Requirement: Action Contracts
The simulation SHALL support action intents for `skill1` through `skill4`, `assignSkill`, `swapSkillSlots`, `toggle_lock`, `stash_deposit`, `stash_withdraw`, `loadout_save`, `loadout_apply`, `quick_prep`, `select_proving_mode`, and `apply_ailment`.

#### Scenario: Process skill and inventory actions
- **WHEN** action intents such as `skill1` or `stash_deposit` are passed into `step()`
- **THEN** the simulation updates the corresponding trait states accordingly

### Requirement: SimEvent Extensions
The simulation SHALL emit typed `SimEvent` entries for `ailmentTick`, `ailmentProc`, `ailmentCleanse`, `skillCast`, `skillHit`, `skillReady`, `passiveProc`, `provingTelemetry`, `rarityUnlock`, and L/R stride `step` events.

#### Scenario: Emit simulation events
- **WHEN** ailments tick, skills cast or hit, or strides occur during a simulation step
- **THEN** corresponding typed events are recorded in the step event buffer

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

### Requirement: Trait Lifecycle Isolation
The simulation SHALL isolate trait updates so that rendering and UI stores never mutate simulation state directly.

#### Scenario: Simulation purity
- **WHEN** simulation steps execute
- **THEN** no DOM elements or Three.js objects are referenced or modified within `src/sim/`

### Requirement: Loadout Management
The simulation SHALL allow saving and applying skill loadouts through specific action commands.

#### Scenario: Save and apply loadouts
- **WHEN** `loadout_save` and `loadout_apply` actions are processed
- **THEN** active skill slots update to match the designated loadout configuration
