# character-entry Specification

## Purpose

Keep character saves independent and let players resume from their chosen slot.

## Requirements

### Requirement: Play starts from a character slot
The title SHALL provide access to gameplay exclusively through character slots.

#### Scenario: Empty slot
- **WHEN** a player chooses an empty slot
- **THEN** confirming a chassis profile creates that character and begins Zone 0, and cancel leaves the slot empty

#### Scenario: Occupied slot
- **WHEN** a player selects a saved character
- **THEN** the game resumes that character directly without a second launch choice

#### Scenario: Ownership
- **WHEN** a player switches slots or deletes a character
- **THEN** saves and reloads stay tied to the correct character
