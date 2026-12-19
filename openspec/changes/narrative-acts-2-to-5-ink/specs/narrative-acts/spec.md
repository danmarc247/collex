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
