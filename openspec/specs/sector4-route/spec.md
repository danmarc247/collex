# sector4-route Specification

## Purpose

The order of the Zones of Sector IV, their floors and bosses, and the ways in and out.

## Requirements

### Requirement: Zones of Sector IV in order
The gate of Outpost IV (`hub_bleach`) SHALL start the Zone that the player chooses: `white_void` (3 floors, level 19), `schematic_vellum` (4 floors, level 21) or `frost_monolith` (5 floors, level 23). `white_void` SHALL be open from the first visit, each other Zone once the Zone before it is cleared. A Zone SHALL start only from this gate. Every floor SHALL use the look, the enemy roster and the level of its Zone.

#### Scenario: The chosen Zone starts
- **WHEN** a player with `white_void` cleared chooses `schematic_vellum` at the gate of Outpost IV
- **THEN** floor 1 of 4 of `schematic_vellum` starts with enemies of its roster around level 21

#### Scenario: A locked Zone stays closed
- **WHEN** `white_void` is not cleared and the command for `schematic_vellum` arrives
- **THEN** the player stays in Outpost IV

#### Scenario: Not from elsewhere
- **WHEN** the command for a Zone of Sector IV arrives in another outpost or inside a running Zone
- **THEN** nothing changes

### Requirement: Floors and boss of a Sector IV Zone
On each floor but the last, the way down SHALL open when all enemies are defeated. On the last floor the Zone boss SHALL appear 120 steps after the last enemy, 3 levels above the Zone. Its defeat SHALL clear the Zone, pay the boss reward and open the way back to Outpost IV. There SHALL be no way back up.

#### Scenario: A Zone from start to end
- **WHEN** a player defeats all enemies of the 3 floors of `white_void`, then its boss, and takes the exit
- **THEN** the player stands in Outpost IV, `white_void` is cleared and `schematic_vellum` is open

### Requirement: Leaving, dying and replaying in Sector IV
Leaving a Zone that is not cleared, or closing the game in it, SHALL keep its current floor for the next start. Death SHALL lead to Outpost IV and reset the Zone to floor 1. A cleared Zone SHALL stay cleared, start again on floor 1 and open nothing twice.

#### Scenario: Game closed on floor 2
- **WHEN** the game is closed on floor 2 of `white_void` and started again
- **THEN** the player stands in Outpost IV with everything they own, and the next start of the Zone begins on floor 2

#### Scenario: Death on floor 2
- **WHEN** the player dies on floor 2 of `schematic_vellum`
- **THEN** the player stands in Outpost IV and the next start of the Zone begins on floor 1

#### Scenario: Replay
- **WHEN** the player clears `white_void` again
- **THEN** the same outposts are open as before

### Requirement: The way from Outpost III to IV and from IV to V
The way onward SHALL open when all three Zones of the Sector are cleared and the gate operator of the outpost has signed it. The operator of Outpost III SHALL say `hub3_ludo_all_zones_clear`, the operator of Outpost IV `hub4_ludo_all_zones_clear`. While the way is closed, the gate SHALL say whether Zones or the signature are missing. The signature SHALL survive a restart.

#### Scenario: Zones missing
- **WHEN** two of three Zones are cleared
- **THEN** the way onward is closed and the gate asks for all three Zones

#### Scenario: Signature missing
- **WHEN** all three Zones are cleared and the operator has not spoken
- **THEN** the way onward is closed and the gate asks for the signature

#### Scenario: Open
- **WHEN** the operator has signed and the player chooses the next outpost
- **THEN** the player arrives there and keeps level, XP, gear, Scrip and story progress
