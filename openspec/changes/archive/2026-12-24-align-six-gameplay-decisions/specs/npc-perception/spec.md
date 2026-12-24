## MODIFIED Requirements

### Requirement: NPCs live in the running game
The sim step SHALL step the hub operator simulation once per step, after the player system and before the enemy system, and SHALL write one `Npc` trait per character (id, x, z, yaw, state, awareness). `snapshot()` SHALL list them without timings. Loading a level SHALL rebuild them from the level seed.

#### Scenario: Hub has its operators
- **WHEN** the hub is loaded with seed 7
- **THEN** three `Npc` traits exist with the ids `quartermaster`, `optics_tech` and `telemetry_archivist` at their anchor positions

#### Scenario: Same seed, same hash
- **WHEN** the hub runs 600 steps twice from seed 7 with the same input list
- **THEN** the two snapshot hashes are equal

#### Scenario: Corroded Noir
- **WHEN** a `corroded_noir` sector is loaded
- **THEN** there are no field encounter NPCs

## REMOVED Requirements

### Requirement: Perception gates the field encounters
**Reason**: The owner retired the invisible call-boxes and sump mechanic.
**Migration**: Stop creating and stepping them. No saved state depends on these encounters.
