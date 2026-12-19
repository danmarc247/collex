## ADDED Requirements

### Requirement: Storage keys and tolerance
The game SHALL persist data in IndexedDB under the keys `collex.save.v1` (run), `collex.settings.v1` (settings) and `collex.story.v1` (story state string). Any storage failure SHALL be swallowed and the game SHALL play on without saves.

#### Scenario: Blocked storage
- **WHEN** IndexedDB throws on read or write (private mode)
- **THEN** reads return nothing, writes are ignored and the game starts a fresh run with default settings

#### Scenario: Story state is a string only
- **WHEN** the stored value under `collex.story.v1` is not a string
- **THEN** it is treated as no story state

### Requirement: Settings content and validation
Settings SHALL hold master, effects and ambience volumes (0 to 1), reducedMotion, subtitles, textScale (0.5 to 2) and quality (auto, minimal, low, mid, high, ultra). A stored value that fails validation SHALL be ignored and replaced by the defaults.

Defaults: master 0.8, effects 0.9, ambience 0.8, reducedMotion false, subtitles true, textScale 1, quality ultra. When nothing valid is stored, reducedMotion SHALL start true if the OS prefers reduced motion.

#### Scenario: Invalid stored settings
- **WHEN** the stored settings hold master 3 or an unknown quality
- **THEN** the defaults are used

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
A save SHALL be JSON with `v` 1, the seed, the inventory (bag of at most 40 items, six equipped slots, stims at most 5, Scrip, Tape and Redactions, next item id) and the run counters kills, deaths, sectorsCleared, bestDepth, compliance (0 to 100), friction (0 to 100) and fellFor. A save that fails validation, or whose item ids are not unique and below nextId, or whose equipped item sits in a foreign slot, SHALL be rejected and a fresh run started.

#### Scenario: Round trip
- **WHEN** a save is written and read back
- **THEN** it validates and the new simulation starts with the same seed, inventory and counters

#### Scenario: Duplicate item ids
- **WHEN** a save holds two items with the same id
- **THEN** it is rejected and the run starts fresh

### Requirement: When the game saves
The game SHALL write the run save (and the story state when the narrator has one) every 12 seconds of play, when the tab becomes hidden and when the game is disposed. A hidden tab during play SHALL also pause the game. Test mode SHALL never load or write saves.

#### Scenario: Autosave interval
- **WHEN** 12 seconds of play pass outside test mode
- **THEN** a save is written

#### Scenario: Tab hidden
- **WHEN** the tab becomes hidden while playing
- **THEN** a save is written and the flow goes to paused

#### Scenario: Test mode ignores saves
- **WHEN** the game boots with `?test=1`
- **THEN** no raw save and no story state are loaded and persist does nothing
