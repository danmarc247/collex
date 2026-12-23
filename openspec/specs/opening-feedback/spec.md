# opening-feedback Specification

## Purpose

Defines how the opening explains choices, Scrip pickup, decoys and rising danger to a new player.

## Requirements

### Requirement: Understandable choices
The game SHALL explain early decisions and show the effects of player actions.

#### Scenario: Opening choices
- **WHEN** a player creates a character
- **THEN** playstyle guidance is visible and backup controls are secondary

#### Scenario: Manual Scrip
- **WHEN** automatic collection is off
- **THEN** nearby Scrip waits for Interact and other resources keep their normal behavior

#### Scenario: Decoy lifetime
- **WHEN** a decoy distracts enemies
- **THEN** a hologram appears at its position until it expires

#### Scenario: Escalation cues
- **WHEN** zone tension rises or a boss changes phase
- **THEN** the existing cue plays with at least twenty seconds between ordinary escalation cues
