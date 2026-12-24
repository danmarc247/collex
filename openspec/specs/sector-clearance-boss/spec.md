# sector-clearance-boss Specification

## Purpose

Track how many hostiles are left on a floor, mark the last ones, then summon the local boss and open the exit once it is defeated.

## Requirements

### Requirement: Clearance Tracking
The simulation SHALL track `initialHostiles`, `defeatedHostiles`, `remainingHostiles`, and `clearancePct` (`0..100`) deterministically at 1/60 s.

#### Scenario: Initial clearance state
- **WHEN** a sector loads with hostiles
- **THEN** `remainingHostiles` equals `initialHostiles` and `clearancePct` is 0

#### Scenario: Defeated hostile update
- **WHEN** a hostile is defeated in simulation
- **THEN** `defeatedHostiles` increments, `remainingHostiles` decrements, and `clearancePct` updates correctly

### Requirement: Straggler Minimap Pings
The simulation SHALL automatically reveal exact straggler coordinates on the minimap/radar when remaining hostiles are between 1 and 5. The marks SHALL follow the hostiles as they move, SHALL show through the fog of war, and SHALL sit on the radar rim for hostiles beyond its range. A summoned boss and the outposts get no such mark.

#### Scenario: Straggler pings active
- **WHEN** `remainingHostiles` is 3
- **THEN** exact straggler coordinates are published to minimap telemetry

#### Scenario: Stragglers in the fog
- **WHEN** one of the last five hostiles sleeps in a room the player has never seen
- **THEN** the radar and the map overlay mark its place

#### Scenario: Straggler pings inactive
- **WHEN** `remainingHostiles` is 6
- **THEN** straggler coordinates are not specially revealed on the minimap

### Requirement: Boss Summon Telegraph
The simulation SHALL trigger a 120-step (2 s) deterministic `bossSummonTelegraph` state when `remainingHostiles` reaches zero, emitting a telegraph beacon and HUD alert.

#### Scenario: Telegraph triggers on zero hostiles
- **WHEN** `remainingHostiles` reaches 0
- **THEN** `sectorCleared` is emitted and `bossSummonTelegraph` timer starts at 120 steps

#### Scenario: Telegraph completion spawns boss
- **WHEN** `bossSummonTelegraph` reaches 0 steps
- **THEN** the local sector boss is spawned at a guaranteed walkable tile `>= 8 m` from K-04

### Requirement: Boss Spawn Tile Selection
The simulation SHALL select a guaranteed walkable spawn tile `>= 8 m` from K-04, falling back to the farthest walkable tile if the room is smaller. Where such a tile exists, it SHALL be on open floor that fits the boss and from which the boss can reach K-04.

#### Scenario: Spawn tile at sufficient distance
- **WHEN** calculating boss spawn tile in a large room
- **THEN** the selected tile is at least 8 meters away from K-04

#### Scenario: Fallback spawn tile in small room
- **WHEN** calculating boss spawn tile in a small room without 8 m distance
- **THEN** the farthest walkable tile is selected as spawn position

#### Scenario: Room for the boss
- **WHEN** a boss spawns in any Zone where open floor of its size with a way to K-04 exists
- **THEN** it stands on such floor and not in a corridor it cannot leave

### Requirement: Exit Gate Lock
The simulation SHALL lock the sector exit/extraction gate during clearance and boss fight, unlocking immediately upon local boss defeat.

#### Scenario: Exit locked during clearance
- **WHEN** `remainingHostiles` is greater than 0 or boss is active
- **THEN** the sector exit gate status is locked

#### Scenario: Exit unlocked upon boss defeat
- **WHEN** the local sector boss is defeated
- **THEN** the sector exit gate unlocks and guaranteed boss loot payout is triggered
- **AND** the payout adds its currency and drops one piece of gear where the boss fell, of tier 3 or of the highest tier the character's level has unlocked, whichever is lower

### Requirement: HUD Progress Bar
The HUD SHALL display a crisp Swiss-brutalist `>= 12px` clearance gauge (`CLEARANCE 0%..100%` + remaining hostiles count) transitioning into the Boss HP/Stagger Banner once summoned.

#### Scenario: Clearance gauge rendering
- **WHEN** sector clearance is in progress
- **THEN** the HUD displays clearance percentage and remaining hostiles with font size at least 12px

#### Scenario: Transition to Boss HP banner
- **WHEN** the local sector boss is summoned
- **THEN** the clearance gauge transitions to display the Boss HP and Stagger Banner
