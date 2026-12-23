# accessibility-hud Specification

## Purpose

Define controller navigation, persistent bindings, text contrast and size, non-color cues and assistive announcements for the HUD.

## Requirements

### Requirement: Gamepad Navigation
The game MUST provide complete gamepad navigation supporting d-pad and analog stick focus traversal across all HUD menus, dialogs, inventory screens, and merchant shops.
#### Scenario: Gamepad Focus Traversal
- **GIVEN** the player is on any HUD menu, shop, or inventory screen
- **WHEN** the player presses d-pad or moves the analog stick
- **THEN** focus moves reliably to the adjacent interactive element with a visible highlight indicator.

### Requirement: Customizable Rebinding
The game MUST support full key and button rebinding for both keyboard and connected gamepads with persistent storage.
#### Scenario: Rebinding Action
- **GIVEN** the player opens the settings and selects an action to rebind
- **WHEN** the player presses a new key or gamepad button
- **THEN** the binding updates successfully and persists across sessions.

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
