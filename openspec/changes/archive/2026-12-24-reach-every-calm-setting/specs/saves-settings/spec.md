## ADDED Requirements

### Requirement: Window without focus
When the window loses the keyboard during play, the game SHALL pause. Menus and test mode SHALL stay as they are.

#### Scenario: Another window takes the keyboard
- **WHEN** the window loses focus while playing
- **THEN** the flow goes to paused
