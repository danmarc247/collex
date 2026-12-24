# npc-routines Specification

## Purpose

The daily shifts of operators and crew in the outposts, without ever keeping the player from a vendor.

## Requirements

### Requirement: Shift clock
The sim SHALL derive a shift step as the level's simulation tick modulo 21,600 (6 minutes). NPC schedules SHALL be functions of the shift step only, so the same tick gives the same block.

#### Scenario: Wrap
- **WHEN** the tick is 21,600 + 1,200
- **THEN** the shift step is 1,200

#### Scenario: Rebuild
- **WHEN** a hub is loaded, left and loaded again
- **THEN** the shift step restarts at 0

### Requirement: Operator schedules
Each hub operator SHALL follow a schedule of blocks in shift steps. Blocks: `console` (at the anchor, existing states), `walk` (a route and back), `break` (stands at a break point). Routes SHALL be waypoint lists authored per hub, each at most 6 m from the anchor.

#### Scenario: At tick 0
- **WHEN** the hub starts
- **THEN** all three operators stand at their anchors in `idle_console`

#### Scenario: Quartermaster walks
- **WHEN** the shift step is 9,500 and the player is 20 m away
- **THEN** the quartermaster is on its crates route, between 0 and 6 m from its anchor

#### Scenario: Break
- **WHEN** the shift step is 18,500 and the player is 20 m away
- **THEN** the quartermaster stands at the bench point and its state is not `barking`

#### Reference: Operator schedules

| Operator | 0 to 8,999 | 9,000 to 10,799 | 10,800 to 17,999 | 18,000 to 19,799 | 19,800 to 21,599 |
|---|---|---|---|---|---|
| quartermaster | console | walk: crates | console | break: bench | console |
| optics_tech | console | console | walk: bench to window | break: window | console |
| telemetry_archivist | console | console | console | walk: rack | break: rack, then console |

### Requirement: Walking speed and arrival
A walking NPC SHALL move at 1.4 m/s (about 0.0233 m per step), follow its route waypoints in order, stop within 0.3 m of each waypoint, and turn at most 6 radians per second. Every pair of consecutive waypoints of every route SHALL be joined by a walkable line on the hub grid.

#### Scenario: Duration of a 4 m leg
- **WHEN** a leg is 4 m long
- **THEN** it takes 4 / 0.0233 = 172 steps, within 3 steps

#### Scenario: Routes are walkable
- **WHEN** every route of every hub is checked with `walkableLine`
- **THEN** all consecutive pairs pass

### Requirement: Vendors are never away when needed
An operator that runs a station SHALL NOT start a `walk` or `break` block while the player is within 8 m of the station or any panel of that station is open; a block already running SHALL end by walking home as soon as either holds. The station itself SHALL work at all times, wherever the operator body stands.

#### Scenario: Player near
- **WHEN** the shift step enters the quartermaster's walk block while the player is 5 m from the stall
- **THEN** the quartermaster stays at the console and the block starts when the player has been farther than 12 m for 60 steps

#### Scenario: Player returns
- **WHEN** the quartermaster is 5 m from its anchor on a walk and the player comes within 8 m
- **THEN** it turns home at once and reaches the anchor in at most 5 / 0.0233 = 215 steps

#### Scenario: Panel open
- **WHEN** the player opens the vendor panel while the operator is away
- **THEN** the panel opens and buying works

### Requirement: Ambient crew
Each hub SHALL hold 2 to 4 bystanders chosen by seed (count = 2 + seed mod 3), each with a role from `sweeper`, `courier`, `smoker` and a place of its own inside the hub. A bystander SHALL stroll and rest in turns within 1.2 m of that place, at walking speed, with random numbers of its own stream. It SHALL stand still for a player it sees within 2.5 m. Bystanders SHALL take no damage, have no collision and follow the perception rules.

#### Scenario: Count by seed
- **WHEN** hubs are generated for seeds 3, 4 and 5
- **THEN** they hold 2, 3 and 4 bystanders (3 mod 3 = 0, 4 mod 3 = 1, 5 mod 3 = 2)

#### Scenario: Loop
- **WHEN** a hub runs 3600 steps with the player far away
- **THEN** every bystander has walked and rested, never moved faster than 1.4 m/s, never left the 1.2 m around its place and always stood on walkable ground

#### Scenario: Player at the entrance
- **WHEN** the player stands at the entrance for 1200 steps
- **THEN** every bystander strolls

#### Scenario: Player close
- **WHEN** a bystander sees the player 2 m away
- **THEN** it stands still and turns to the player until the player leaves

#### Scenario: No collision
- **WHEN** the player walks through a bystander
- **THEN** the player's speed is unchanged

### Requirement: Step budget
All NPC systems (3 operators, up to 4 bystanders, field encounters) SHALL cost at most 0.3 ms per simulation step and allocate nothing per step.

#### Scenario: Benchmark
- **WHEN** 3600 steps of a full hub run
- **THEN** the median NPC time per step is under 0.3 ms
