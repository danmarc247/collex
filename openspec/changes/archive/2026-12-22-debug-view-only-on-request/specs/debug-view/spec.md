## MODIFIED Requirements

### Requirement: Opening the debug view
The debug view SHALL be a dialog titled with the build label, toggled by Tab or F9 or the DBG [TAB] trigger button at the top left, and closed by Escape or its HIDE button. A production build SHALL offer the button and the keys only with `?debug=1` in the address; the dev server SHALL always offer them. In test mode (`?test=1`) the keys SHALL do nothing and the trigger button SHALL be hidden. It SHALL capture game input while open.

#### Scenario: Toggle with Tab
- **WHEN** Tab is pressed outside test mode on the dev server
- **THEN** the view opens, and a second Tab closes it

#### Scenario: Production build
- **WHEN** a production build runs without `?debug=1` and F9 or Tab is pressed
- **THEN** the view stays closed and the trigger button is hidden, while with `?debug=1` both work

#### Scenario: Test mode
- **WHEN** the game runs with `?test=1` and F9 is pressed
- **THEN** the view stays closed and the trigger button is hidden

#### Scenario: Escape closes first
- **WHEN** the view is open over other overlays and Escape is pressed
- **THEN** the debug view closes before anything else
