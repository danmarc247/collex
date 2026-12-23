# Capability: Sector 01 Level Progression

## ADDED Requirements

### Requirement: Deterministic Sector 01 Wing Progression
The simulation SHALL generate Sector 01 (`corroded_noir`) wing layouts deterministically from a numeric seed through five ordered stages (`Entry Airlock`, `Drainage Spine`, `Industrial Junction`, `Sump Chambers`, `Boss Vault`), ensuring a guaranteed navigable path with escalating enemy pack density and combat encounters.

#### Scenario: Wing sequence generates in strict ordered progression
- **GIVEN** a simulation initialized with `seed = 42` and Sector 01 loaded
- **WHEN** the level graph is inspected from the entry point
- **THEN** rooms appear in sequence: `Entry Airlock`, `Drainage Spine`, `Industrial Junction`, `Sump Chambers`, and `Boss Vault`
- **AND** a valid navigable path connects entry to boss vault without dead ends

#### Scenario: Enemy pack difficulty scales with wing depth
- **GIVEN** enemy spawns across Sector 01 wings
- **WHEN** comparing `Entry Airlock` pack threat rating to `Sump Chambers` and `Boss Vault`
- **THEN** threat ratings scale monotonically by at least 150% from airlock to vault
- **AND** two runs with identical seed generate byte-identical enemy placements

### Requirement: Environmental Hazards and Interactive Storytelling
Sector 01 SHALL populate interactive environmental elements and hazards including corroded grates, wet asphalt puddles, coolant pools inflicting minor acid buildup, destructible cover crates/barrels, wall intercom call-boxes with lore triggers, and a non-hostile sump-pump mechanic encounter.

#### Scenario: Coolant pools inflict deterministic hazard buildup
- **GIVEN** the player steps onto a coolant pool tile in `Drainage Spine`
- **WHEN** simulation steps run for `10` ticks inside the pool
- **THEN** player hazard buildup increases by a deterministic rate per step
- **AND** stepping off the pool stops accumulation and initiates decay

#### Scenario: Destructible cover objects break under weapons fire
- **GIVEN** a cover crate placed in `Industrial Junction` with `10` HP
- **WHEN** the player deals `15` damage to the crate via ranged attack
- **AND** simulation runs `1` step
- **THEN** the crate entity is destroyed, removed from the ECS world, and drops scrip currency

#### Scenario: Intercom call-box triggers Sector I narrative lore
- **GIVEN** the player interacts with an active wall intercom call-box in `Industrial Junction`
- **WHEN** the interaction action is processed in simulation step
- **THEN** simulation events emit an intercom dialogue trigger
- **AND** Sector I Ink story state advances by one node

### Requirement: Outpost-04 Hub-to-Sector Loop and Extraction
The game SHALL manage the complete Outpost-04 loop: deploying into Sector 01 via the Gate, clearing wing objectives and boss, extracting via the Sump Vault Exit with collected scrip, or tactical extraction/return on player death carrying a scrip penalty, vendor restock scaling, and narrative state updates.

#### Scenario: Successful boss extraction transfers loot and advances hub state
- **GIVEN** the player defeats the Sector 01 boss and reaches the `Boss Vault` exit portal
- **WHEN** extraction action is triggered and processed
- **THEN** player scrip and salvage inventory are successfully transferred to Outpost-04 hub storage
- **AND** vendor stock refreshes with higher tier items
- **AND** Sector I Ink narrative state registers Sector 01 completion

#### Scenario: Player death applies scrip penalty and returns to Outpost-04
- **GIVEN** the player's HP reaches `0` during a Sector 01 combat encounter
- **WHEN** death simulation step resolves
- **THEN** the player respawns at Outpost-04 hub med-bay
- **AND** carried scrip is reduced by a `20%` penalty
- **AND** active sector progress resets while hub vendor inventory remains intact
