# hub-reactive-progression Specification

## Purpose

How Outpost-04 reacts to the campaign: the first arrival, the marks over operators with news, and the wall with results.

## Requirements

### Requirement: ShiftIntro Hub Integration
The simulation SHALL initialize `shiftIntro` sequence states (`arrival_lift`, `kroll_briefing`, `gear_draw`, `gate_deploy`, `complete`) within Outpost-04 and support clean `?test=1` skipping.
#### Scenario: Player starts new game in Outpost-04
- **WHEN** the player spawns in Outpost-04 with default save state
- **THEN** the hub initiates `shiftIntro` at `arrival_lift` state and renders diegetic objective beacons leading to Kroll briefing.
#### Scenario: Player uses test mode skip
- **WHEN** the game boots with `?test=1` parameter
- **THEN** the `shiftIntro` sequence immediately transitions to `complete` state and unlocks all hub modules.

### Requirement: Operator Debrief Beacons
The system SHALL track unread Ink chapter and post-run dialogue for Pell, Solis, and Kroll, exposing reactive overhead `!` markers and minimap pins.
#### Scenario: Operator has unread dialogue
- **WHEN** a sector run completes and unlocks new dialogue for Pell
- **THEN** a diegetic overhead `!` beacon appears above Pell and a minimap pin is activated.
#### Scenario: Player reads operator dialogue
- **WHEN** the player interacts with Pell and completes the dialogue tree
- **THEN** the overhead `!` beacon and minimap pin are cleared.

### Requirement: Telemetry and Trophy Wall Board
Outpost-04 SHALL feature an interactive telemetry and trophy wall board displaying which of the three Zones of Sector 01 are cleared, how many rare enemies were neutralized in Sector 01, a plaque per Zone boss, and the fastest extraction. The extraction time SHALL be the simulation steps from the first deployment into a Zone until its boss is dead. Both records SHALL be kept in the save.
#### Scenario: Board displays sector clear status
- **WHEN** the player inspects the telemetry board in Outpost-04
- **THEN** it renders the cleared Zones of Sector 01 (e.g. 2/3) from saved world state.
#### Scenario: Repeated clears
- **WHEN** the first Zone is cleared three times
- **THEN** one Zone, one plaque and one hologram node are lit; only a save without Zone records counts clears instead

#### Scenario: Rares and extraction time
- **WHEN** rares die in Sector 01 and a Zone run ends, with a restart in between
- **THEN** the board shows their number and the steps of the shortest run, and a run whose beginning was not timed is not logged

#### Scenario: Capstone boss plaque updates
- **WHEN** the capstone boss of Sector 01 is defeated and saved
- **THEN** the telemetry board displays the permanent capstone boss defeat plaque and fastest extraction tick count.
