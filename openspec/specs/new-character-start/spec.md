# new-character-start Specification

## Purpose

Reset character progress and inventory when a player starts a new game.

## Requirements

### Requirement: Empty starting inventory
A new character SHALL start with an empty bag, an empty stash, 0 stims, 0 Scrip, 0 Tape & Bolts and 0 Redactions. The only item it owns SHALL be one equipped level 1 tier 1 Rebar Pole-Cannon (`rebar_halberd`) with its granted skill. All other equipment slots SHALL be empty.

#### Scenario: New character owns only the issue weapon
- **WHEN** a simulation is created without a save
- **THEN** the bag and the stash hold 0 items, and stims, Scrip, Tape & Bolts and Redactions are 0
- **AND** `equipped.weapon` is a tier 1, level 1 `rebar_halberd` and every other slot is `null`

#### Scenario: Dodge works without boots
- **WHEN** a new character with empty boots fires the dodge action with full energy
- **THEN** it dodges as before

#### Scenario: Roster and simulation agree
- **WHEN** a character is created in a roster slot
- **THEN** its stored inventory equals the inventory of a simulation created without a save

### Requirement: New Game resets the whole character
Starting the prologue from a roster slot without a save SHALL replace all character state of the previously loaded game: inventory, equipment, stash, loadouts, skills, passives, sector progress and rarity progress. It SHALL not change the save of any other slot.

#### Scenario: New character after playing another one
- **GIVEN** a loaded character with items in the bag, the stash and the equipment slots
- **WHEN** a character is created in another slot and its prologue starts
- **THEN** the new character owns only the issue weapon
- **AND** the save of the first slot is unchanged

#### Scenario: Existing saves keep their items
- **WHEN** a save made before this change is loaded
- **THEN** its bag, equipment, stims and currencies are unchanged
