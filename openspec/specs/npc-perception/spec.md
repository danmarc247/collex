# npc-perception Specification

## Purpose

How the people of the game see, hear and react to the player, in the same way for every seed.

## Requirements

### Requirement: NPCs live in the running game
The sim step SHALL step the hub operator simulation and the field encounter simulation once per step, after the player system and before the enemy system, and SHALL write one `Npc` trait per character (id, x, z, yaw, state, awareness). `snapshot()` SHALL list them without timings. Loading a level SHALL rebuild them from the level seed.

#### Scenario: Hub has its operators
- **WHEN** the hub is loaded with seed 7
- **THEN** three `Npc` traits exist with the ids `quartermaster`, `optics_tech` and `telemetry_archivist` at their anchor positions

#### Scenario: Same seed, same hash
- **WHEN** the hub runs 600 steps twice from seed 7 with the same input list
- **THEN** the two snapshot hashes are equal

#### Scenario: Corroded Noir
- **WHEN** a `corroded_noir` sector with a call-box anchor is loaded
- **THEN** a call-box `Npc` trait exists in state `idle`

### Requirement: Sight
A non-hostile NPC SHALL see the player when the player is within 9 m, inside a cone of 55 degrees to either side of the NPC's yaw, and the hex line of sight between them is clear; it SHALL also sense the player within 1.5 m in any direction when the line is clear.

#### Scenario: In the cone
- **WHEN** an operator faces +z and the player stands 5 m ahead on open floor
- **THEN** the player is seen

#### Scenario: Behind the NPC
- **WHEN** the player stands 5 m directly behind an operator who faces +z
- **THEN** the player is not seen

#### Scenario: Close sense
- **WHEN** the player stands 1.2 m behind the operator
- **THEN** the player is seen

#### Scenario: Cone edge
- **WHEN** the player stands 5 m away at 54 degrees off the facing, and then at 56 degrees
- **THEN** the player is seen at 54 degrees and not seen at 56 degrees

#### Scenario: Wall
- **WHEN** a wall hex lies between an operator and the player 4 m away in the cone
- **THEN** the player is not seen

### Requirement: Awareness meter
Each NPC SHALL hold an awareness value from 0 to 1. While the player is seen, awareness SHALL rise each step by 1/20 at 3 m or less, 1/45 beyond 3 m up to 6 m, and 1/90 beyond 6 m up to 9 m; while not seen it SHALL fall by 1/120 per step. It SHALL be clamped to 0 and 1.

#### Scenario: Worked example, near
- **WHEN** the player stands 2 m in front of an operator for 20 steps
- **THEN** awareness is 1.0 after the 20th step

#### Scenario: Worked example, far
- **WHEN** the player stands 8 m in the cone for 45 steps
- **THEN** awareness is 45 x (1/90) = 0.5

#### Scenario: Decay
- **WHEN** awareness is 1.0 and the player leaves the cone
- **THEN** awareness is 0 after 120 steps (2 s), and 0.5 after 60 steps

### Requirement: Awareness states
Awareness SHALL map to states: below 0.35 `unaware`, from 0.35 to below 0.7 `curious`, from 0.7 `alert`. Entering `curious` SHALL turn the NPC toward the player at its Yuka turn limit; entering `alert` SHALL set the existing operator state `greet_ready` (or `notice_player` for an operator that has not yet barked). Leaving `alert` below 0.55 SHALL return the operator to `idle_console` after its facing has turned home. The states SHALL have a hysteresis of 0.15 at each edge.

#### Scenario: Curious turn
- **WHEN** awareness crosses 0.35 on an operator facing away at 90 degrees
- **THEN** its yaw turns toward the player and reaches within 10 degrees in at most 60 steps

#### Scenario: Alert greets
- **WHEN** awareness crosses 0.7
- **THEN** the operator state is `greet_ready`

#### Scenario: No flicker
- **WHEN** awareness rises to 0.71, falls to 0.66 and rises to 0.72
- **THEN** the state stays `alert` throughout

### Requirement: Hearing
An NPC SHALL hear a sim event when the distance to the event is at most the radius in the table below; the radius SHALL be halved when no hex line of sight exists between the NPC and the event. A heard event SHALL raise awareness to at least 0.5, store the event position as the last heard point and turn the NPC toward it.

| Event | Radius (m) |
|---|---|
| `dodge` | 6 |
| player `hit` taken | 10 |
| `propBreak` | 14 |
| `shot` | 22 |
| `static` | 30 |
| `explosion` | 40 |

#### Scenario: Shot across the hub
- **WHEN** a `shot` event occurs 18 m from an operator with open line of sight
- **THEN** the operator's awareness is at least 0.5 and it turns toward the shot

#### Scenario: Shot behind a wall
- **WHEN** the same shot occurs 18 m away with a wall between
- **THEN** the effective radius is 11 m and the operator does not hear it

#### Scenario: Explosion
- **WHEN** an explosion occurs 35 m away with a wall between
- **THEN** the effective radius is 20 m and it is not heard; at 35 m with open sight it is heard

### Requirement: Startle and brace
A bystander that hears a `shot`, `static` or `explosion` within 12 m SHALL cower for 120 steps (2 s), then resume its routine; an operator SHALL brace (state `barking` is cancelled, yaw toward the event) for 60 steps. A cower or brace SHALL NOT start while another is running (no stacking).

#### Scenario: Cower length
- **WHEN** a bystander hears an explosion 8 m away at step 0 and a second one at step 30
- **THEN** it is cowering from step 0 to step 120, and the second does not extend it

#### Scenario: Far explosion
- **WHEN** an explosion occurs 20 m from a bystander
- **THEN** it hears it (awareness 0.5) but does not cower

### Requirement: Perception gates the field encounters
The sump mechanic SHALL count its 180 steps of patience only while it sees the player (sight rules above) and no weapon is raised; a `shot` or `explosion` heard by it SHALL reset the patience to 0 like an attack. The call-box SHALL ring on the 4.5 m rule unchanged.

#### Scenario: Behind the mechanic
- **WHEN** the player waits 3.2 m behind the mechanic for 200 steps
- **THEN** it stays `guarded`

#### Scenario: Seen and patient
- **WHEN** the player waits 3.2 m in front of the mechanic for 180 steps without attacking
- **THEN** it becomes `trusted_trade` as before

#### Scenario: Gunshot far away
- **WHEN** a shot is fired 15 m from the mechanic at step 100 of the player's wait
- **THEN** the patience restarts and the trade opens 180 steps after the shot at the earliest

### Requirement: Deterministic, no random source
Perception and reactions SHALL use no `Math.random`, `Date.now` or frame delta, and SHALL draw any chance from the seeded stream of `src/sim/core/rng.ts` keyed by the NPC id. The perception code SHALL NOT import `three` or the DOM.

#### Scenario: Static check
- **WHEN** the perception and routine modules are read as text
- **THEN** none contains `Math.random`, `Date.now`, `performance.now` or an import of `three`

#### Scenario: Throwing random
- **WHEN** `Math.random` is replaced by a function that throws and the hub runs 600 steps
- **THEN** no error is thrown
