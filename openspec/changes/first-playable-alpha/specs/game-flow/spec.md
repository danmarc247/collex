## ADDED Requirements

### Requirement: Travel
The gate in the hub SHALL lead to Tenement Row, the Foundry Vaults and the Stacks; a sector's exit SHALL open when its elite or boss room is cleared and lead onward or back to the hub.

#### Scenario: Travel builds the next level
- **WHEN** a travel command to tenement is processed near the gate
- **THEN** the scene is tenement, the player stands at its start and a level event is emitted

#### Scenario: Exit opens
- **WHEN** every enemy of the elite room is dead
- **THEN** exitOpen is true and an exitOpen event is emitted

#### Scenario: Stacks descend
- **WHEN** the exit of stacks floor 2 is used
- **THEN** the scene is stacks at depth 3

### Requirement: Death and respawn
At zero health the flow SHALL become dead; respawn SHALL return the player to the hub with full health, keep items and restock the merchant.

#### Scenario: Die and respawn
- **WHEN** the player's health reaches zero and respawn is commanded
- **THEN** the scene is hub, health is full and the death count rose by one

### Requirement: Saves
Owned things and run counters SHALL survive a reload through a validated save.

#### Scenario: Save round trip
- **WHEN** a save is written, parsed by the save schema and loaded into a new simulation
- **THEN** inventory and counters are equal

#### Scenario: Broken save is ignored
- **WHEN** a save fails the schema
- **THEN** a fresh run starts

### Requirement: Test hooks
`window.__game` SHALL offer ready, error, snapshot, step, frame, setActions, setCamera and bench; in test mode only hooks advance the simulation.

#### Scenario: Stepping is exact
- **WHEN** `step(120)` is called
- **THEN** the snapshot's tick rose by 120
