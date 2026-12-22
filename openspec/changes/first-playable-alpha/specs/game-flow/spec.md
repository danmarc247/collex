## ADDED Requirements

### Requirement: Travel
The gate in the hub SHALL lead to Tenement Row, the Foundry Vaults and the Stacks. A sector's exit SHALL open when its elite or boss room is cleared and lead onward: the tenement exit to the foundry, the foundry exit to the hub and a stacks exit one floor deeper. A travel to the hub from inside a sector SHALL also be allowed.

#### Scenario: Travel builds the next level
- **WHEN** a travel command to tenement is processed near the gate
- **THEN** the scene is tenement, the player stands at its start and a level event is emitted

#### Scenario: Exit opens
- **WHEN** every enemy of the elite room is dead
- **THEN** exitOpen is true and an exitOpen event is emitted

#### Scenario: Tenement leads on
- **WHEN** the open exit of the tenement is used
- **THEN** the scene is foundry at depth 0

#### Scenario: Foundry leads home
- **WHEN** the open exit of the foundry is used
- **THEN** the scene is hub

#### Scenario: Gate needed
- **WHEN** a travel command to the stacks is processed in the hub with the player 5 m from the gate
- **THEN** nothing happens

#### Scenario: Stacks descend
- **WHEN** the exit of stacks floor 2 is used
- **THEN** the scene is stacks at depth 3

### Requirement: Death and respawn
At zero health the flow SHALL become dead; respawn SHALL return the player to the hub with full health and energy, keep items, remove a tenth of the Scrip (rounded down) from Unit Level 20 on, reset the kill streak and restock the merchant.

#### Scenario: Die and respawn
- **WHEN** the player's health reaches zero and respawn is commanded
- **THEN** the scene is hub, health is full and the death count rose by one

#### Scenario: Respawn costs Scrip
- **WHEN** the player respawns holding 103 Scrip at Unit Level 20
- **THEN** 10 Scrip are gone and 93 are left

### Requirement: Saves
Owned things and run counters SHALL survive a reload through a validated save.

#### Scenario: Save round trip
- **WHEN** a save is written, parsed by the save schema and loaded into a new simulation
- **THEN** inventory and counters are equal

#### Scenario: Broken save is ignored
- **WHEN** a save fails the schema
- **THEN** a fresh run starts

### Requirement: Test hooks
`window.__game` SHALL offer ready, error, snapshot, step, frame, setActions, setCamera, bench and probe; in test mode only hooks advance the simulation. The full contract is in the `test-hooks` capability.

#### Scenario: Stepping is exact
- **WHEN** `step(120)` is called
- **THEN** the snapshot's tick rose by 120
