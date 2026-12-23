# hud-viewport-scale Specification

## Purpose

Keep HUD panels readable and inside the viewport from compact layouts to 4K while respecting text and interface settings.

## Requirements

### Requirement: Viewport scale formula
The HUD SHALL derive a view scale `s_view` from the window's inner size in CSS pixels: `r = min(w / 1280, h / 720)`, `s_view = clamp(round(r^0.6, 0.1), 0.8, 2.0)`, where `round(x, 0.1)` rounds to the nearest tenth. The pure function `hudViewScale(w, h)` SHALL implement it without reading the DOM.

#### Scenario: Worked examples
- **WHEN** `hudViewScale` is called for 640x360, 1280x720, 1920x1080, 2560x1440 and 3840x2160
- **THEN** it returns 0.8 (r 0.5, raw 0.66, floor), 1.0 (r 1.0), 1.3 (r 1.5, raw 1.276), 1.5 (r 2.0, raw 1.516) and 1.9 (r 3.0, raw 1.933)

#### Scenario: Clamps
- **WHEN** `hudViewScale` is called for 320x180 and for 7680x4320
- **THEN** it returns 0.8 and 2.0

#### Scenario: Narrow window uses the smaller axis
- **WHEN** `hudViewScale` is called for 1920x480
- **THEN** it returns 0.8, because `h / 720` (0.667, raw 0.78) is the smaller ratio and is raised to the floor

#### Scenario: Pure
- **WHEN** `hudViewScale(1920, 1080)` is called 1000 times
- **THEN** the result is 1.3 every time and no global state is read

### Requirement: Effective HUD scale
`--hud-scale` on the HUD root SHALL equal `base * textScale`, where `base` is `s_view` when the Interface scale setting is `auto` and the chosen number (0.8 to 2.0 in steps of 0.1) otherwise, and `textScale` is the existing text size setting (0.85 through 1.3 in steps of 0.05). The product SHALL be clamped to 0.7 to 2.6. The HUD SHALL update the variable on `resize` at most once per animation frame and only when the value changes.

#### Scenario: Auto at 1920x1080
- **WHEN** the window is 1920x1080, interface scale is Auto and text size is Normal (1)
- **THEN** `--hud-scale` is 1.3 and the HUD root font size is 18.2 px

#### Scenario: Text size multiplies
- **WHEN** the window is 1280x720, interface scale is Auto and text size is Extra large (1.3)
- **THEN** `--hud-scale` is 1.3

#### Scenario: Override replaces the derived part
- **WHEN** the window is 3840x2160 and interface scale is set to 1.2 with text size Normal
- **THEN** `--hud-scale` is 1.2 and the HUD root font size is 16.8 px

#### Scenario: Product clamp
- **WHEN** interface scale is 2.0 and text size is 1.3
- **THEN** `--hud-scale` is 2.6

#### Scenario: Resize writes once per frame
- **WHEN** the window is resized 20 times within one animation frame to sizes that give the same scale
- **THEN** the style of the HUD root is written 0 times in that frame

### Requirement: Interface scale setting
The settings screen SHALL offer "Interface scale" with the options Auto and 0.8 to 2.0 in steps of 0.1 (14 options), saved with the other settings under the key `uiScale` (zod: `'auto'` or a number from 0.8 to 2.0), default `'auto'`. A saved settings object without `uiScale` SHALL load with `'auto'`.

#### Scenario: Saved and restored
- **WHEN** the player picks 1.4 and the game is reloaded
- **THEN** the select shows 1.4 and `--hud-scale` is `1.4 * textScale`

#### Scenario: Old save
- **WHEN** a settings object saved before this change (no `uiScale`) is loaded
- **THEN** loading succeeds and `uiScale` is `'auto'`

#### Scenario: Invalid value
- **WHEN** the stored `uiScale` is 5
- **THEN** the settings fall back to their defaults and the game starts

### Requirement: Compact layout
The HUD root SHALL carry `data-hud="compact"` when `w / --hud-scale < 1000` or `h / --hud-scale < 560`, and `data-hud="full"` otherwise. In the compact layout the place banner SHALL be one line (no depth line), each currency SHALL show its icon and number without its name, hotbar slots SHALL show their key and icon without the label, and the weapon name SHALL be cut with an ellipsis at 10 characters.

#### Scenario: Thresholds at the five sizes
- **WHEN** interface scale is Auto and text size is Normal at 640x360, 1280x720, 1920x1080, 2560x1440 and 3840x2160
- **THEN** the HUD is compact at 640x360 (logical 800x450) and full at the other four (logical 1280x720, 1477x831, 1707x960, 2021x1137)

#### Scenario: Large text can trigger compact
- **WHEN** the window is 1280x720 and text size is 1.3
- **THEN** the logical size is 985x554 and the HUD is compact

#### Scenario: Weapon name does not overflow
- **WHEN** the equipped weapon is "Boom-Pole Sonic Cannon" in the compact layout
- **THEN** the hotbar weapon label shows at most 10 characters ending in an ellipsis and its `scrollWidth` does not exceed its `clientWidth`

### Requirement: No overlapping HUD regions
The HUD SHALL mark its panels with `data-hud-region` set to `bars`, `meters`, `stims`, `currencies`, `place`, `streak`, `minimap` and `hotbar`. The bounding rectangles of the regions that are visible SHALL NOT intersect, and every rectangle SHALL lie inside the viewport.

#### Scenario: No overlap at five sizes
- **WHEN** the HUD shows its busiest state (place banner, streak, 6 currencies digits wide, 99 stims, the longest weapon name) at 640x360, 1280x720, 1920x1080, 2560x1440 and 3840x2160
- **THEN** no two region rectangles intersect and none extends outside the viewport

#### Scenario: No overlap at text sizes
- **WHEN** the same state is checked at 1280x720 with text size 0.85 and with 1.3
- **THEN** no two region rectangles intersect

#### Scenario: The reported case
- **WHEN** the window is 640x360
- **THEN** the `place` rectangle does not intersect `currencies`, and the `hotbar` rectangle does not intersect `meters` or `stims`

### Requirement: Dialogs fit the logical viewport
Every dialog SHALL be at most `100vw - 16 px` wide and `100vh - 16 px` high, and SHALL scroll inside its body rather than the page.

#### Scenario: Character screen at 4K
- **WHEN** the character tab is open at 3840x2160 with Auto scale
- **THEN** the dialog's width in CSS pixels is between 55 and 85 percent of the viewport width, and the page has no scroll bar

#### Scenario: Character screen at 640x360
- **WHEN** the character tab is open at 640x360
- **THEN** the dialog fits inside 624x344 px and its body scrolls vertically
