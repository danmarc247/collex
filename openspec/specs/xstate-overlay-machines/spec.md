# xstate-overlay-machines Specification

## Purpose

Decide which one panel is open over the game (inventory, skill loadout, station, tactical map, world atlas, settings, conversation, stash, bounties, telemetry, calibration or debug) with one XState v5 machine. Focus, Escape and the menus of title, pause and death are specified in `menu-screen-stack`.

## Requirements

### Requirement: Overlay Mutual Exclusion
The system SHALL ensure that only one primary UI overlay is active at a time, preventing modal collisions or overlapping backdrop traps.

#### Scenario: Opening an overlay when another is open
- **WHEN** the player requests to open the `inventory` overlay while `worldMap` is active
- **THEN** the machine goes directly to `inventory`, and no other overlay is visible.

### Requirement: Deterministic Dismissal and Toggle
Escape, a click on the backdrop and the key of the panel SHALL close the active overlay, play the close sound and return the focus to the element that opened it when it is still connected.

#### Scenario: Pressing Escape with an active overlay
- **WHEN** the player presses the Escape key while an overlay such as `settings` is open
- **THEN** only that overlay closes; opened during play, the game goes on, and opened from the pause screen, the pause screen is shown again.

#### Scenario: Press that opened the window
- **WHEN** a mouse press on a station, person or gate opens a window and the button is released beside that window
- **THEN** the window stays open; only a press that begins beside an open window closes it

### Requirement: Test Inspection Hook
The HUD root SHALL carry the state of the machine in `data-overlay`. `hud.capturesInput()` SHALL be true while any overlay is open or the flow is not playing.

#### Scenario: Inspecting overlay state in tests
- **WHEN** an overlay opens and closes during play
- **THEN** `data-overlay` names it and then `none`, and `hud.capturesInput()` is true and then false
