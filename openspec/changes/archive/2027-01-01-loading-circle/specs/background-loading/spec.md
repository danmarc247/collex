# background-loading Specification

## MODIFIED Requirements

### Requirement: Title before level
Before the title the game SHALL download and unpack what the first places of the character need, then build, compile and draw the first place once, unseen, behind the loading circle. No level SHALL be shown or kept with the title. When the downloads take longer than 45 seconds or the browser asks to save data, the title SHALL open without them. A preparation that fails SHALL not keep the title away.

#### Scenario: Title appears without a level
- **WHEN** the game opens on the title screen
- **THEN** the first place has been prepared and is kept out of the picture

#### Scenario: Start in the prepared place
- **WHEN** a new character starts in Zone 0, or a saved one in the place it was left in without a page reload
- **THEN** the prepared place is used as it stands and is not built or compiled a second time

#### Scenario: Start somewhere else
- **WHEN** the start leads to another place than the prepared one
- **THEN** the prepared place is released before the other one is built

#### Scenario: Start builds the level
- **WHEN** the player starts from the title and no level is built
- **THEN** the loading screen covers the view until the level is complete, and no file of the first place is downloaded again
