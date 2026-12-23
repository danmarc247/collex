## MODIFIED Requirements
### Requirement: Opening the debug view
The debug view SHALL be a dialog titled with the build label, toggled by Tab or F9 or the DBG [TAB] trigger button at the top left, and closed by Escape or its HIDE button. Both production and development builds SHALL offer the button and keys by default. In test mode (`?test=1`) the keys SHALL do nothing and the trigger button SHALL be hidden. It SHALL capture game input while open.

#### Scenario: Toggle with Tab
- **WHEN** Tab is pressed outside test mode on the dev server
- **THEN** the view opens, and a second Tab closes it

#### Scenario: Production build
- **WHEN** a production build runs without `?debug=1` and F9 or Tab is pressed
- **THEN** the view opens and the trigger button is visible

#### Scenario: Test mode
- **WHEN** the game runs with `?test=1` and F9 is pressed
- **THEN** the view stays closed and the trigger button is hidden

#### Scenario: Escape closes first
- **WHEN** the view is open over other overlays and Escape is pressed
- **THEN** the debug view closes before anything else

### Requirement: Tabs
The view SHALL open on SANDBOX / SUMMON with REVIEW next to it. It SHALL also offer AUTO-PLAY, LIVE STATE, LIBRARY LAB, BEADS, OPENSPEC, INK GRAPH, INSPECTOR, 16 TILESETS, 5 OUTPOSTS, ENEMY ECOLOGY, TEXTURES & SHADERS, ASSET GALLERY, VFX CATALOG, ITEM ICONS and GLYPHS. A log line at the bottom SHALL show the last command result. On compact displays the tabs SHALL scroll horizontally to leave room for the active panel.

#### Scenario: Default tab
- **WHEN** the view is opened the first time
- **THEN** the sandbox tab is active

#### Scenario: Log after command
- **WHEN** a sandbox button is pressed
- **THEN** the log line shows the message returned by the game and a click sound plays

#### Scenario: No game binding
- **WHEN** a button is pressed and the HUD has no debug handler
- **THEN** the log reads "No live game binding"
