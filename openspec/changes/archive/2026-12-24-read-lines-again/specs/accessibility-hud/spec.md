## ADDED Requirements

### Requirement: Spoken lines can be read again
The pause screen SHALL list the last 20 spoken lines with their speakers, newest first, also while *Subtitles* is off. Without any line it SHALL show no list. The list SHALL be scrollable by keyboard.

#### Scenario: Lines to read again
- **WHEN** 25 lines were spoken and the game is paused
- **THEN** the pause screen lists the last 20, newest first

#### Scenario: No lines yet
- **WHEN** the game is paused before anyone spoke
- **THEN** no list is shown
