# saves-settings Specification

## Purpose

Preserve progress and player preferences across sessions.

## Requirements

### Requirement: Storage keys and tolerance
The game SHALL persist data in IndexedDB under the keys `collex.save.v1` (run), `collex.settings.v1` (settings) and `collex.story.v1` (story state string). Any storage failure SHALL be swallowed and the game SHALL play on without saves.

#### Scenario: Blocked storage
- **WHEN** IndexedDB throws on read or write (private mode)
- **THEN** reads return nothing, writes are ignored and the game starts a fresh run with default settings

#### Scenario: Keys cannot be listed
- **WHEN** the browser refuses to list the storage keys (private mode)
- **THEN** the list is empty and nothing is thrown

#### Scenario: Story state is a string only
- **WHEN** the stored value under `collex.story.v1` is not a string
- **THEN** it is treated as no story state

### Requirement: Settings content and validation
Settings SHALL hold, among the options of the settings screen, the master, effects, ambience and music volumes (0 to 1), reducedMotion, subtitles, the text size (0.85 to 1.3; stored values from 0.5 to 2 are accepted and limited to that range) and quality (auto, minimal, low, mid, high, ultra). A stored value that fails validation SHALL be ignored and replaced by the defaults.

#### Scenario: Invalid stored settings
- **WHEN** the stored settings hold master 3 or an unknown quality
- **THEN** the defaults are used

### Requirement: Settings defaults
The settings SHALL have these defaults: master 0.8, effects 0.9, ambience 0.8, music 0.7, reducedMotion false, subtitles true, textScale 1, quality ultra. When nothing valid is stored, reducedMotion SHALL start true if the OS prefers reduced motion.

#### Scenario: OS reduced motion
- **WHEN** nothing is stored and the OS prefers reduced motion
- **THEN** reducedMotion is true and all other values are the defaults

### Requirement: Settings are written on change
Every settings change SHALL update the HUD store, re-apply the volumes and the reduced-motion flag of the views at once, and write the settings to storage. In test mode (`?test=1`) nothing SHALL be written.

#### Scenario: Slider moved
- **WHEN** the master volume slider is set to 0.5 outside test mode
- **THEN** the store holds master 0.5 and the settings are stored

#### Scenario: Test mode writes nothing
- **WHEN** a setting changes in test mode
- **THEN** the store changes and storage is not touched

### Requirement: What a run save holds
A save SHALL be JSON with `v` 2, the seed, the inventory, the run counters, the character level and the XP towards the next level, each within the limits of the reference below. An invalid save SHALL be handled by *Recovery from an unreadable save* of `save-recovery`; item ids that are not unique and below nextId, or an equipped item in a foreign slot, make it invalid. Loading SHALL restore level and XP, and maximum health SHALL follow from the level. A best depth SHALL NOT be written.

#### Scenario: Round trip
- **WHEN** a save is written and read back
- **THEN** it validates and the new simulation starts with the same seed, inventory and counters

#### Scenario: Duplicate item ids
- **WHEN** a save holds two items with the same id
- **THEN** it is rejected and recovery starts

#### Scenario: Level and XP survive
- **WHEN** a save is written at level 7 with 55 XP and loaded
- **THEN** the level is 7, XP is 55, XP needed is that of level 7 and maximum health is 172

#### Scenario: Invalid level or XP
- **WHEN** a save holds level 0, level 100, a fractional level or XP at or above the next threshold before level 30
- **THEN** it is rejected and recovery starts

#### Scenario: Save with a best depth
- **WHEN** a save from before 24 Dec 2026 without an Outpost record holds 1 cleared sector and best depth 3
- **THEN** it loads in the hub of the fourth Outpost and the next save holds no best depth

#### Reference: What a run save holds

| Part | Content and limits |
|---|---|
| inventory | bag of at most 40 items, six equipped slots, legacy stims at most 5, optional stimCooldown in steps from 0 to 900, Scrip, Alloy & Bolts and Cipher Keys, next item id |
| run counters | kills, deaths, sectorsCleared, compliance (0 to 100), friction (0 to 100), fellFor |
| character | level 1 to 30 and XP below the next threshold until the cap. Writes at level 30 store 0 XP. Valid legacy level values from 31 through 99 migrate to 30 |

### Requirement: When the game saves
The game SHALL write the run save (and the story state when the narrator has one) every 12 seconds of play, after every floor change, when the tab becomes hidden, on `pagehide` and when the game is disposed. A hidden tab during play SHALL also pause the game. Test mode SHALL never load or write saves.

#### Scenario: Autosave interval
- **WHEN** 12 seconds of play pass outside test mode
- **THEN** a save is written

#### Scenario: Tab hidden
- **WHEN** the tab becomes hidden while playing
- **THEN** a save is written and the flow goes to paused

#### Scenario: Tab closed

- **WHEN** a `pagehide` event fires during play
- **THEN** a save write has started before the handler returns

#### Scenario: Next floor

- **WHEN** the player enters floor 2 of a Zone
- **THEN** the stored save names that Zone and floor 2

#### Scenario: Test mode ignores saves
- **WHEN** the game boots with `?test=1`
- **THEN** no raw save and no story state are loaded and persist does nothing

### Requirement: Save and story are written together
The save and the story SHALL be taken at the same moment and written in one transaction: both are stored or neither.

#### Scenario: Story cannot be written
- **WHEN** the story of a save cannot be written
- **THEN** the stored save stays the old one too, and the next save writes both

### Requirement: A save holds answers not applied yet
What an answer in a talk did to compliance and friction SHALL be in the save even when no simulation step has applied it yet.

#### Scenario: Answer not applied yet
- **WHEN** the page closes after an answer and before the next simulation step
- **THEN** the save holds the changed compliance and friction, limited to 0 to 100

### Requirement: Older saves migrate
A save with `v` 1 (written before level and XP were saved) SHALL be upgraded on read to version 2 with level 1 and 0 XP, and then validated like any other save. The storage key stays `collex.save.v1`.

#### Scenario: Version 1 save
- **WHEN** a version 1 save without level and XP is read
- **THEN** it loads, the character is level 1 with 0 XP and 100 maximum health

### Requirement: Save backup
A backup exported on the title screen SHALL hold the character list, the shared ledger, and the save and story of every character. Restoring it SHALL replace all characters. The file SHALL be checked before anything is written; a file that cannot be used SHALL be refused with the reason and SHALL change nothing. A game that is already loaded SHALL NOT continue with a restored character or save over it; starting SHALL load that character's save.

#### Scenario: Restore after losing everything
- **WHEN** a backup is exported, all browser storage is cleared and the backup is restored
- **THEN** every slot loads with the same level, items and story as before

#### Scenario: Backup that cannot be used
- **WHEN** the file is damaged, of an unknown version, or an old backup without saves
- **THEN** the restore is refused with the reason, and characters, saves and ledger are unchanged

#### Scenario: Restore over the running game
- **WHEN** a backup is restored after quitting a character to the title screen
- **THEN** the loaded game no longer saves to that slot, and starting loads the restored save

### Requirement: Window without focus
When the window loses the keyboard during play, the game SHALL pause. Menus and test mode SHALL stay as they are.

#### Scenario: Another window takes the keyboard
- **WHEN** the window loses focus while playing
- **THEN** the flow goes to paused
