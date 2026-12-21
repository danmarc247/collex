# Spec Deltas: Narrative Acts II to V Ink Branches

## ADDED Requirements

### Requirement: Outpost Hub Operator Triads
The system SHALL manage operator triads in Outposts 02 through 05 via Ink story nodes.
#### Scenario: Operator triad dialog branch
- **GIVEN** player is at Outpost 02 hub operator triad
- **WHEN** player interacts with the operator triad
- **THEN** Ink story branches into Compliance and Friction choices
- **AND** state updates deterministically

### Requirement: Compliance vs Friction Faction Branching
The system SHALL track faction allegiance based on player choices across Acts II and III.
#### Scenario: Faction choice selection
- **GIVEN** player is presented with faction dialogue
- **WHEN** player selects Compliance or Friction dialogue option
- **THEN** faction meter updates and locks subsequent node options accordingly

### Requirement: Field Intercom Dispatches
The system SHALL trigger field intercom dispatches during regional exploration.
#### Scenario: Intercom dispatch activation
- **GIVEN** player enters proximity of field intercom node
- **WHEN** intercom dispatch signal is triggered
- **THEN** Ink dispatch message plays via HUD text store

### Requirement: Act V Three Endings
The system SHALL resolve Act V into one of three distinct endings: quiet, courtesy, or audit.
#### Scenario: Ending resolution
- **GIVEN** player reaches final Ink choice node in Act V
- **WHEN** final choice is submitted
- **THEN** story resolves to quiet, courtesy, or audit based on accumulated faction and choice flags

### Requirement: Outposts III to V speak with their own cast
Every station of Outposts III, IV and V SHALL greet the player with a knot written for that outpost (`greet_gallery_*`, `greet_bleach_*`, `greet_collapse_*`). Each outpost SHALL have an arrival scene and a scene after each cleared zone, with three answers each.

#### Scenario: Greeting at a later outpost
- **WHEN** any of the seven stations is opened at hub depth 2, 3 or 4, with no scene waiting or with a scene already heard
- **THEN** the greeting of that outpost plays, and never the generic `greet_<station>` text

#### Scenario: Outpost scene
- **WHEN** a `hub4_*` or `hub5_*` scene opens
- **THEN** the person named by the scene speaks, exactly three answers are offered, and every answer ends the scene

### Requirement: Every zone and capstone of Sectors II to V has an intercom dispatch
Each zone of Sectors II to V, the last map `wet_room_finale` and each Sector capstone SHALL have one field intercom dispatch, played once per run.

#### Scenario: Zone entry
- **WHEN** the player is in a zone of Sectors II to V and no conversation is open
- **THEN** the dispatch of that zone plays once; a capstone boss event selects the dispatch of the boss; in a hub none plays

### Requirement: Post-story scenes in every outpost
After the last boss, each of the seven operators in each of the five outposts SHALL have one closing scene with three answers, after which the station is purely functional.

#### Scenario: Closing scene
- **WHEN** a `post_story_*` scene opens
- **THEN** the operator says the station is functional from now on and refers to Sector V, and all three answers end the scene
