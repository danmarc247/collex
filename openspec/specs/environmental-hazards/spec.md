# environmental-hazards Specification

## Purpose

Slag canisters, coolant conduits, steam valves and tripwires in the Zones.

## Requirements

### Requirement: Explosive Slag Canisters
The simulation SHALL define explosive slag canisters that detonate when damaged by weapon fire or explosions, dealing radial fire damage and applying burn buildup in a deterministic area. A canister caught in the blast SHALL explode after its own warning fuse.

#### Scenario: Slag canister detonates on damage and triggers chain reaction
- **GIVEN** an explosive slag canister at grid position `(10, 5)` and a second canister within its blast radius
- **WHEN** incoming projectile damage reduces the first canister's HP to zero
- **THEN** the first canister explodes, dealing deterministic AoE damage and inflicting `burn` buildup on entities in range
- **AND** the second canister lights its fuse and explodes when that has run out

### Requirement: Live Coolant Conduits
The simulation SHALL define live coolant conduits that rupture upon weapon impact, releasing a localized freezing vapor field that slows movement speed and applies cold/freeze buildup.

#### Scenario: Coolant conduit rupture slows player and enemies
- **GIVEN** an intact coolant conduit
- **WHEN** a weapon impact breaches the conduit
- **THEN** a freezing vapor field is created for a fixed duration, reducing movement speed by `40%` for units inside the zone

### Requirement: Steam Pressure Valves
The simulation SHALL define steam pressure valves that vent high-pressure steam at regular temporal intervals across line-of-sight rays, staggering units and obscuring visibility.

#### Scenario: Steam valve vents periodically on fixed step cadence
- **GIVEN** an active steam valve with a fixed venting interval
- **WHEN** simulation time reaches the venting interval phase
- **THEN** a linear steam blast projects forward, applying stagger and knockback to any unit in the ray path

### Requirement: Tripwire Arc Beacons
The simulation SHALL define tripwire arc beacons that project an energy beam across corridors, triggering shock buildup and chained lightning arcs when crossed by entities.

#### Scenario: Crossing arc beacon triggers shock and lightning chain
- **GIVEN** a tripwire arc beacon spanning a corridor
- **WHEN** the player or an enemy crosses the beam path
- **THEN** `shock` buildup is applied instantly and lightning arcs to the nearest adjacent unit within range

### Requirement: Where hazards stand
Hazards SHALL be placed in combat Zones from Sector II on, the same for the same seed. Sector I, the outposts and the arena of the last fight SHALL have none.

#### Scenario: Levels without hazards
- **WHEN** a Sector I Zone, an outpost or the arena of the last fight is entered
- **THEN** the simulation holds no hazards there
- **AND** a combat Zone from Sector II on has them, and they run inside `step()`

#### Scenario: Hazards are drawn where they are
- **WHEN** a level with hazards is shown
- **THEN** every canister, coolant pipe, steam jet and tripwire of the simulation is drawn at its place, and a broken one looks broken
