## MODIFIED Requirements

### Requirement: Title menu

The title screen SHALL offer the character slots, Settings and Credits, a hint line and the build label, and SHALL have no other way to start play (`character-entry`) than the labelled debug start of `debug-view`, which is absent in test mode. Settings SHALL open the settings dialog.

#### Scenario: Ways into the game

- **WHEN** the title screen is shown
- **THEN** play can be started only from a character slot or, outside test mode, with the debug start

#### Scenario: Settings

- **WHEN** Settings is activated and closed again
- **THEN** the title screen shows with the focus back on Settings
