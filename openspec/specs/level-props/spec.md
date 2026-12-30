# level-props Specification

## Purpose

Place environmental props without obstructing traversal.

## Requirements

### Requirement: Prop kinds and rules
A level SHALL place props of 21 kinds (crate, barrel, barrel_red, dumpster, vending, telescreen, pipe, cable_spool, plywood_flat, scaffold, locker, table, chair, office_chair, floodlight_stand, camera_post, rubble, ac_unit, terminal, cart, booth). Each kind SHALL be solid or not and breakable or not by a fixed table.

#### Scenario: Table is complete
- **WHEN** the prop rules are read for every prop kind
- **THEN** each kind has exactly one entry

#### Scenario: Generated props follow the table
- **WHEN** a sector is generated for seed 7
- **THEN** every prop's solid and breakable flags equal the entry of its kind

#### Reference: Prop kinds and rules

| Rule | Kinds |
|---|---|
| Solid and breakable | crate, barrel_red, telescreen, plywood_flat, locker, table, floodlight_stand, camera_post, terminal, cart |
| Solid and not breakable | barrel, dumpster, vending, pipe, scaffold, ac_unit, booth |
| Not solid and breakable | cable_spool, chair, office_chair |
| Not solid and not breakable | rubble |

### Requirement: Strikes find props in the arc
A strike SHALL hit every breakable prop within its range plus 0.5 m and, unless the arc is a full circle, inside the arc widened by the angle that 0.5 m subtends at the prop's distance.

#### Scenario: Prop in front
- **WHEN** a crate stands 1.5 m ahead of a swing with range 1.9 m and arc 1.2 rad
- **THEN** the crate is hit

#### Scenario: Prop behind
- **WHEN** the crate stands 1.5 m behind the swing
- **THEN** it is not hit

### Requirement: Breaking opens the cell
A broken solid prop SHALL be marked broken, SHALL make its floor cell walkable again unless another unbroken solid prop shares the cell, and SHALL force a flow field rebuild.

#### Scenario: Walk through
- **WHEN** a solid crate in a corridor is broken
- **THEN** the cell is walkable and the player can pass

#### Scenario: Shared cell stays blocked
- **WHEN** two solid props share one cell and one breaks
- **THEN** the cell stays blocked

### Requirement: Crate, camera post and barrel results
A broken crate SHALL drop scrip of 2 to 6 from the loot random stream. A broken camera post SHALL add 8 Friction and drop one redaction. A broken red barrel SHALL explode.

#### Scenario: Crate drops scrip
- **WHEN** a crate breaks
- **THEN** a scrip drop of 2 to 6 appears at its position

#### Scenario: Camera post adds Friction
- **WHEN** a camera post breaks
- **THEN** Friction rises by 8 and a redaction drop appears

### Requirement: Barrel explosions chain
An explosion SHALL have radius 3.5 m and deal 40 damage (before armour, flat for enemies and percentage for the player) to every enemy, the player and every breakable prop inside it, with enemy knockback 1.5 m. Explosions SHALL run in order until none is queued, at most 256 per step.

#### Scenario: Enemy in range
- **WHEN** a red barrel explodes with an enemy 2 m away
- **THEN** the enemy takes 40 damage minus its flat armour (at least 1) and an explosion event with radius 3.5 is emitted

#### Scenario: Chain
- **WHEN** two red barrels stand 2 m apart and one is broken
- **THEN** the second also breaks in the same step and explodes

#### Scenario: Player outside
- **WHEN** the player stands 4 m from the barrel
- **THEN** the player takes no damage

### Requirement: The first hit breaks a prop
Every breakable prop of a level SHALL become one entity that breaks at the first strike that deals 1 damage or more, whatever its kind. Other props SHALL take no damage.

#### Scenario: One hit breaks a crate
- **WHEN** a crate is struck for 1 damage
- **THEN** it breaks and a propBreak event with kind `crate#<index>` is emitted at its position

#### Scenario: Unbreakable stays
- **WHEN** a dumpster is struck
- **THEN** nothing happens to it

### Requirement: Damaged deck fittings
Every playable level SHALL have cosmetic broken pipework, dim faulty lights, steam and chipped deck pieces selected consistently for the same layout. These SHALL leave collision, targeting, navigation and rewards unchanged. Reduced flashing SHALL steady the lights and reduced motion SHALL stop drift.

#### Scenario: Occupied edges
- **WHEN** a level loads twice with the same seed
- **THEN** its fittings use the same positions and leave its simulation data untouched

#### Scenario: Comfortable lighting
- **WHEN** flashing and motion are reduced
- **THEN** the fixtures and vapour stay still
