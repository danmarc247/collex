# hub-lessons Specification

## Purpose

TBD - created by archiving change one-hub-lesson. Update Purpose after archive.

## Requirements

### Requirement: One introduction at a time
The campaign SHALL teach one action at a time, preserve story and travel, and keep combat gear usable without advanced configuration.

#### Scenario: First shift
- **WHEN** a new player visits Outpost-04
- **THEN** Kroll gives the destination, Pell explains healing, and the gate offers the first mission without challenge controls or locked destinations

#### Scenario: A single lesson on returning
- **WHEN** several lessons are eligible after a clear
- **THEN** one character explains one action and no further lesson starts before another clear, including after reload

#### Scenario: Advanced tools
- **WHEN** the player is below level 20
- **THEN** profile tuning, modifier breakdowns and saved builds stay out of the way, and challenge settings wait until at least 25

#### Scenario: Full services follow scaling at all five outposts
- **WHEN** a character has cleared every campaign map once and returns to any outpost
- **THEN** the gate offers all shared services, replay choices, partners and trials regardless of level or return order
- **AND** extra levels or repeated clears of the same map alone never unlock the complete set
