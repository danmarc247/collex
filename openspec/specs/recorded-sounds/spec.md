# recorded-sounds Specification

## Purpose

Effect sounds rendered offline with synthesis tools: how they are checked, stored and played beside the generated sounds.

## Requirements

### Requirement: Clean recordings
Every recorded effect SHALL start and end in silence without a click, SHALL hold no constant offset, SHALL peak at -1.5 dB or lower and SHALL meet the loudness target of its group. It SHALL be made from a committed score or patch.

#### Scenario: Measured recording
- **WHEN** every shipped recording is decoded and measured
- **THEN** peak, loudness, offset, edges and length lie within the limits of its group

### Requirement: Variants
A sound that a fight repeats SHALL have at least four variants and SHALL NOT play the same variant twice in a row.

#### Scenario: Ten hits in a row
- **WHEN** the same hit plays ten times
- **THEN** no variant follows itself

### Requirement: Never silent
If a recording is missing, still loading or cannot be decoded, the generated sound of the same name SHALL play at once.

#### Scenario: Missing file
- **WHEN** a recording cannot be loaded
- **THEN** the generated sound plays and the game reports no error to the player

### Requirement: Warnings stay audible
Attack warnings SHALL stay at least 3 dB above the rest of the fight in their own band while 30 enemies fight.

#### Scenario: Crowded fight
- **WHEN** the sound of a fight with 30 enemies is rendered offline with a warning in it
- **THEN** the warning is at least 3 dB louder in its band than the mix without it

### Requirement: Sounds stay small
A recorded effect SHALL be at most 60 KB, the recordings of one Zone at most 1.5 MB, and those loaded before the title at most 300 KB.

#### Scenario: Size of the recordings
- **WHEN** the shipped recordings are added up per group
- **THEN** each total is within its limit
