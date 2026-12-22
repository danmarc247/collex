## ADDED Requirements

### Requirement: Character startup
Normal startup SHALL retire incompatible characters once and introduce a title, where only the owner's `menu.mp3` may play as music, with deferred character selection.

#### Scenario: First boot after upgrade
- **WHEN** old characters exist on normal startup
- **THEN** the roster and their saves, story and copies are purged once while settings, account data and subsequent characters survive

#### Scenario: Loader audio
- **WHEN** the loader is present and audio is permitted
- **THEN** a low hum with static fades out as COLLEX appears and muted players hear nothing

#### Scenario: Menu
- **WHEN** the title opens
- **THEN** the logo precedes six slots, Settings and Credits, with no Exit and subtle hover feedback

#### Scenario: Start or resume
- **WHEN** a player confirms a new character or continues a saved one
- **THEN** a new character enters Zone 0 with the chosen or default class and a returning character loads its own save
