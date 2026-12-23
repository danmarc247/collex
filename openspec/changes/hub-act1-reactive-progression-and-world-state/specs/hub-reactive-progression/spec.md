# hub-reactive-progression Specification

## ADDED Requirements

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
Outpost-04 SHALL feature an interactive telemetry and trophy wall board displaying Sector 01 wing clear status, rare enemy neutralization tallies, capstone boss defeat plaques, and fastest extraction tick counts.
#### Scenario: Board displays sector clear status
- **WHEN** the player inspects the telemetry board in Outpost-04
- **THEN** it renders Sector 01 wing clear progress (e.g. 3/5 wings cleared) from saved world state.
#### Scenario: Capstone boss plaque updates
- **WHEN** the capstone boss of Sector 01 is defeated and saved
- **THEN** the telemetry board displays the permanent capstone boss defeat plaque and fastest extraction tick count.

### Requirement: Staging Environmental Evolution
Outpost-04 environment SHALL deterministically evolve as player lifetime `deaths`, `runs`, and `know()` accumulation increase.
#### Scenario: Supply crates stack after runs
- **WHEN** lifetime run count increases past threshold milestones
- **THEN** identical-batch supply crates visibly accumulate beside Pell's workstation.
#### Scenario: Chronometer and countermeasure gear update
- **WHEN** player `know()` and death count surpass Sector 1 progression thresholds
- **THEN** the frozen wall chronometer displays accumulated shift duration and countermeasure gear is highlighted on the staging rack.
