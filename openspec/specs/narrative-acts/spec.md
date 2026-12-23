# narrative-acts Specification

## Purpose

Coordinate outpost conversations, zone intercoms, gate scenes and endings with player choices and campaign progress across Sectors II–V.

## Requirements

### Requirement: Outpost Hub Operator Triads
The system SHALL manage operator triads in Outposts 02 through 05 via Ink story nodes.
#### Scenario: Operator triad dialog branch
- **GIVEN** player is at Outpost 02 hub operator triad
- **WHEN** player interacts with the operator triad
- **THEN** Ink story branches into Compliance and Friction choices
- **AND** state updates deterministically

### Requirement: Compliance vs Friction Faction Branching
The system SHALL track faction allegiance based on player choices across Sectors II and III.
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

### Requirement: Sector V Three Endings
The system SHALL resolve Sector V into one of three distinct endings: quiet, courtesy, or audit.
#### Scenario: Ending resolution
- **GIVEN** player reaches final Ink choice node in Sector V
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

#### Scenario: Every scene is told
- **WHEN** the player opens the stations of Outposts III, IV and V after arriving and after each cleared zone
- **THEN** every arrival and zone scene of that outpost plays once, the arrival first, and the station then opens as on any other visit

#### Scenario: Foundry line stays in the Foundry
- **WHEN** a zone of Sectors III to V is entered
- **THEN** the line about entering the Foundry does not play

### Requirement: Every zone and capstone of Sectors II to V has an intercom dispatch
Each zone of Sectors II to V, the last map `wet_room_finale` and each Sector capstone SHALL have one field intercom dispatch, played once per run.

#### Scenario: Zone entry
- **WHEN** the player is in a zone of Sectors II to V and no conversation is open
- **THEN** the dispatch of that zone plays once; a capstone boss event selects the dispatch of the boss; in a hub none plays

### Requirement: Post-story scenes in every outpost
After any ending of the story, each of the seven operators in each of the five outposts SHALL have one closing scene with three answers, after which the station is purely functional.

#### Scenario: Closing scene
- **WHEN** a `post_story_*` scene opens
- **THEN** the operator says the station is functional from now on and refers to Sector V, and all three answers end the scene

### Requirement: Chapter 15 waits for the open last gate
Chapter 15 SHALL be due only at the gate of Outpost V, after the scene `hub5_ludo_all_zones_clear` (all three zones of Sector V cleared) has played, with chapter 14 told and know() >= 80.

#### Scenario: Gate before the last gate is open
- **WHEN** the gate of any outpost is opened with chapter 14 told and know() >= 80, but `hub5_ludo_all_zones_clear` has not played
- **THEN** chapter 15 does not start

#### Scenario: Gate after the last gate is open
- **WHEN** the gate of Outpost V is opened after `hub5_ludo_all_zones_clear`, with chapter 14 told and know() >= 80
- **THEN** chapter 15 starts; at Outposts II to IV it does not

### Requirement: Lines follow what the player already holds
Lines about the umbrella in Outposts IV and V SHALL speak of it as given once the player has it, and Teddy's Triptych Monolith scene SHALL not present the bedroom plan as new once chapter 8 is told.

#### Scenario: Umbrella already given
- **WHEN** Odalys's drawer scene or umbrella greetings play with `has_umbrella` true
- **THEN** no line promises the umbrella for later

#### Scenario: Bedroom plan already seen
- **WHEN** `hub3_teddy_triptych_clear` plays after chapter 8
- **THEN** Teddy names it as another copy of the same plan

### Requirement: Closing talks follow the reached ending
The closing talks in which the rain has stopped SHALL belong to the endings `quiet`, `courtesy` and `audit`. After `renewal` every closing talk SHALL be a rainy one, in which it still rains and the person barely remembers Unit K-04.

#### Scenario: Closing talk after the renewal
- **WHEN** any `post_story_*` scene opens with the ending `renewal`
- **THEN** the `renewed_*` scene of that person plays, with three answers; after a refusal it never does

### Requirement: Chapter 14 waits for Outpost IV
Chapter 14 SHALL start only at Philippa's desk in Outposts IV and V.

#### Scenario: Night writer revealed late
- **WHEN** the supervisor station opens with chapter 14 ready
- **THEN** it starts in Outposts IV and V and not in Outposts I to III

### Requirement: No stored choice without a use
Every story choice that is stored SHALL be read somewhere. Removing one SHALL NOT break older saves.

#### Scenario: Early choices remembered
- **WHEN** the player kept Pell's receipt, refused Marguerite's drill or matched K-03's serial
- **THEN** a line near the end of the story refers to it

#### Scenario: Old save
- **WHEN** a save holds a choice that no longer exists
- **THEN** it loads with its chapters and conversation intact
