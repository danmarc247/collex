# opening Specification

## Purpose

Make the first minutes fair and understandable: what a new character owns, what the game explains, and how early fights read. The prologue corridor is specified in `prologue-onboarding`, the first two outposts in `outpost-guidance`.

## Requirements

### Requirement: Empty starting inventory
A new character SHALL start with an empty bag, an empty stash, 0 stims, 0 Scrip, 0 Alloy & Bolts and 0 Cipher Keys. The only item it owns SHALL be one equipped level 1 tier 1 Rebar Hammer (`rebar_halberd`) with its granted skill and no affixes. All other equipment slots SHALL be empty.

#### Scenario: New character owns only the issue weapon
- **WHEN** a simulation is created without a save
- **THEN** the bag and the stash hold 0 items, and stims, Scrip, Alloy & Bolts and Cipher Keys are 0
- **AND** `equipped.weapon` is a tier 1, level 1 `rebar_halberd` without affixes and every other slot is `null`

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
- **WHEN** an older save is loaded
- **THEN** its bag, equipment, stims and currencies are unchanged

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

### Requirement: Fair opening campaign
The game SHALL make the opening campaign readable and reward combat progression.

#### Scenario: Opening route
- **WHEN** a new player follows Zone 0 into Outpost-04
- **THEN** prompts teach one action at a time, dialogue pages precede replies and the gate offers Sector I

#### Scenario: Combat visibility
- **WHEN** walls or paint interfere with a fight
- **THEN** obstructing walls reveal silhouettes and warnings and attacks and floor traps have visible warnings

#### Scenario: Encounter pacing
- **WHEN** comparable equipment is used against a boss
- **THEN** floor guards keep the durability of a boss, the finale has several phases and sustained rifle fire does not trivialise Sector I
