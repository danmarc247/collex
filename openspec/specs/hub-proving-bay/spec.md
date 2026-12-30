# hub-proving-bay Specification

## Purpose

Let players compare weapons and abilities against repeatable targets in Outpost-04 without spending supplies or risking death.

## Requirements

### Requirement: Proving Bay Console Selection
Players SHALL be able to interact with a physical Console in Outpost-04 to select between 3 target configurations: `single_standin`, `three_pack_cluster`, and `armored_elite`.

#### Scenario: Select single standin target
- **WHEN** the player interacts with the Proving Bay console and selects `single_standin`
- **THEN** exactly one unarmored dummy entity is spawned in the bay area with baseline HP and deterministic reset timers.

#### Scenario: Select armored elite target
- **WHEN** the player selects `armored_elite` from the console
- **THEN** a heavy armored dummy is spawned with reinforced damage reduction and ailment resistance profiles.

### Requirement: Automatic HP and State Reset
Targets SHALL automatically reset their HP and status after 3 seconds of combat inactivity or instantly upon console interaction.

#### Scenario: Idle reset after three seconds
- **WHEN** no damage is dealt to any proving bay target for 180 simulation ticks (3 seconds)
- **THEN** all active targets restore full HP and clear all lingering ailment stacks.

### Requirement: Live Combat Telemetry Tracking
The system SHALL track rolling 5-second DPS, peak crit, total hits, and active ailment buildup/procs via `SimEvent` emissions.

#### Scenario: Emit rolling DPS and hit stats
- **WHEN** weapons or active skills deal damage to targets in the proving bay
- **THEN** `SimEvent` fires telemetry updates containing the rolling 5-second DPS, peak critical hit value, and total hit count.

### Requirement: Zero Resource Penalty and Energy Restoration
Testing in the Proving Bay SHALL never consume stimpacks, never trigger death or scrip loss, and SHALL restore energy rapidly when stepping out of the bay.

#### Scenario: Prevent stimpack consumption and death
- **WHEN** player HP drops to zero while inside the Proving Bay zone
- **THEN** death and scrip loss are prevented, HP is instantly restored to full, and player is safely reset to the bay entrance.

#### Scenario: A death with another cause during a trial
- **WHEN** player HP drops to zero from anything but a trial strike while a chassis trial runs, inside the bay or during the short time outside it
- **THEN** the trial ends, the health and energy from before the trial return, no death or scrip loss is recorded, and the player stands at the bay entrance

### Requirement: WebGPU TSL Armored Dummy Visuals
Targets SHALL render as WebGPU/TSL industrial armored dummy silhouettes with hit-flash materials and telegraph ring decals, fully supporting `?forceWebGL=1`.

#### Scenario: Render hit-flash on damage
- **WHEN** a proving bay target takes damage
- **THEN** the TSL material flashes high-luminance emissive for 6 simulation ticks before smoothly returning to baseline.

### Requirement: HUD Proving Readout and Damage Numbers
The game SHALL render floating damage numbers via `WorldTextLayer` and a compact HUD telemetry card showing current test metrics.

#### Scenario: Display HUD telemetry card
- **WHEN** the proving bay session is active
- **THEN** a compact HUD card displays current rolling DPS, peak crit, and active target configuration.
