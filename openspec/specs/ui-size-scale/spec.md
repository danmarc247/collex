# ui-size-scale Specification

## Purpose

One scale of spacing, widths, control heights and text sizes that dialogs and panels share and that follows the interface scale of the window.

## Requirements

### Requirement: Shared size tokens
The HUD root SHALL define spacing tokens of 2, 4, 8, 12, 16, 24 and 32 px, text tokens, control heights and dialog widths, each multiplied by `--hud-scale`. Text tokens SHALL NOT fall below 12 px.

#### Scenario: Tokens follow the interface scale
- **WHEN** the HUD is shown at 1280x720 and at 3840x2160 with Auto scale
- **THEN** the `md` spacing token computes to 12 px and 22.8 px

#### Scenario: Text floor
- **WHEN** the HUD is shown at 640x360
- **THEN** the smallest text token computes to 12 px

### Requirement: Dialog spacing uses the tokens
Stylesheets for dialogs, station panels, conversations, the character sheet, the skill loadout and the world map SHALL take padding, margin and gap from the spacing tokens. Raw pixel values above 1 px SHALL be rejected by the unit tests.

#### Scenario: Raw spacing is rejected
- **WHEN** a dialog stylesheet contains `padding: 14px`
- **THEN** the size check names the file and the declaration

### Requirement: Dialogs keep their proportions
Title, pause, settings, death, conversation, station and skill loadout dialogs SHALL use a named width. When space allows, the ratio of dialog width to its text size at 1920x1080 and 3840x2160 SHALL stay within 5% of the ratio at 1280x720.

#### Scenario: Same line length at 4K
- **WHEN** each of those dialogs is opened at 1280x720, 1920x1080 and 3840x2160
- **THEN** its width divided by its text size differs by at most 5%

#### Scenario: Every dialog stays inside the window
- **WHEN** each of those dialogs is opened at 640x360, 1280x720, 1920x1080 and 3840x2160
- **THEN** its box lies inside the window and its content does not overflow sideways

### Requirement: Controls grow with their text
Dialog buttons SHALL have a minimum height of 28 px multiplied by the interface scale, and never less than 24 px.

#### Scenario: Buttons at each size
- **WHEN** each of those dialogs is opened at 640x360, 1280x720, 1920x1080 and 3840x2160
- **THEN** every visible button is at least as high as the minimum for that scale
