# accessibility-hud Specification

## Purpose

Define controller navigation, text contrast and size, non-colour cues, assistive announcements and the automated accessibility check for the HUD. Rebinding of keys and buttons is specified in `input-bindings`.

## Requirements

### Requirement: Gamepad Navigation
The game MUST provide complete gamepad navigation supporting d-pad and analog stick focus traversal across all HUD menus, dialogs, inventory screens, and merchant shops.
#### Scenario: Gamepad Focus Traversal
- **GIVEN** the player is on any HUD menu, shop, or inventory screen
- **WHEN** the player presses d-pad or moves the analog stick
- **THEN** focus moves reliably to the adjacent interactive element with a visible highlight indicator.

### Requirement: WCAG AA and Text Floor
All HUD text, buttons, and UI elements MUST maintain WCAG AA contrast ratios and enforce a minimum font size floor of 12px.
#### Scenario: Contrast and Font Verification
- **GIVEN** the HUD is rendered in game or test mode
- **WHEN** inspected via accessibility automated tests
- **THEN** all text elements meet or exceed WCAG AA contrast and 12px sizing rules.

### Requirement: Colorblind-Safe Icons
Tiers, item qualities, and active player ailments MUST be distinguished by distinct shape icons and patterns in addition to color.
#### Scenario: Colorblind Icon Rendering
- **GIVEN** items or ailments are displayed in the HUD
- **WHEN** rendered with color disabled or viewed under red/green deficiency simulation
- **THEN** distinct symbols and patterns ensure immediate comprehension.

### Requirement: Screen-Reader ARIA Live Regions
DOM-based HUD overlays and interactive elements MUST expose ARIA live regions and semantic attributes for screen-reader accessibility.
#### Scenario: ARIA Announcement
- **GIVEN** a notification or critical gameplay event occurs in the HUD
- **WHEN** the UI updates
- **THEN** an ARIA live region announces the event text to screen-readers.

### Requirement: Automated accessibility check
The end-to-end suite SHALL run `@axe-core/playwright` on gameplay, pause, settings, controls, inventory, character tab, one station panel and the title at 1280x720 and 640x360 with `?test=1&forceWebGL=1`, and SHALL fail on any violation of impact `serious` or `critical`. The result of every other impact SHALL be written to the test report. The check SHALL include the rules for name, role, value, focus order, colour contrast and `aria-hidden` focus.

#### Scenario: Clean screens
- **WHEN** the axe check runs on the 8 screens at both sizes
- **THEN** 16 scans finish with 0 serious or critical violations

#### Scenario: A violation fails the run
- **WHEN** a button without an accessible name is added to the settings screen
- **THEN** the axe test fails and names the button

#### Scenario: Report
- **WHEN** the suite finishes
- **THEN** the report lists the minor and moderate findings, if any, per screen and size

### Requirement: Screen effect sliders cover boss climaxes
The *Camera shake* and *Screen flash* sliders SHALL scale the shake and the flash of a boss climax.

#### Scenario: Sliders at zero
- **WHEN** both sliders are 0 and a boss announces itself
- **THEN** the camera does not shake and no flash starts

### Requirement: Announce appearances, not clocks
A status ailment or hazard and the boss alert SHALL be announced once when they appear; their timers and countdowns SHALL be hidden from assistive technology. Each dialogue page SHALL be announced once, whole, however it is typed on screen.

#### Scenario: Burning
- **WHEN** BURN becomes active and its timer then counts down
- **THEN** "BURN active" is announced once and no time is read

#### Scenario: Boss alert
- **WHEN** the summon countdown runs under the boss alert
- **THEN** the alert is not announced again

#### Scenario: Dialogue page
- **WHEN** a page is typed letter by letter
- **THEN** a hidden polite region receives the whole page once

### Requirement: Terminal follows the bindings
The Outpost-04 terminal SHALL accept the player's keys for up, down and interact besides its built-in keys.

#### Scenario: Rebound keys
- **WHEN** down is bound to K and the terminal is in use
- **THEN** K moves the selection down

### Requirement: Faded and small HUD text
Muted text in a faded HUD zone SHALL keep a contrast of at least 4.5:1, and the compass letters of the radar SHALL be at least 12 px.

#### Scenario: In combat
- **WHEN** the top-left zone fades during a fight
- **THEN** its muted text keeps 4.5:1

#### Scenario: Compass
- **WHEN** the radar is drawn
- **THEN** N, E, S and W use a font of at least 12 px

### Requirement: System contrast preference
A first start SHALL use the high-contrast skin when the system asks for more contrast or forces its colours. A skin the player chose SHALL stay. With forced colours, meters, marks and icons SHALL keep their own colours.

#### Scenario: More contrast asked for
- **WHEN** the game starts without saved settings and the system asks for more contrast
- **THEN** the high-contrast skin is on

#### Scenario: Meters under forced colours
- **WHEN** the system forces its colours
- **THEN** the fill of the health bar keeps its colour

### Requirement: Map lettering floor
Letters and marks drawn on the radar and the big map SHALL be at least 12 px high at every text size.

#### Scenario: Smallest text size on the maps
- **WHEN** the radar and the big map are drawn at the smallest text size
- **THEN** no font below 12 px is used
