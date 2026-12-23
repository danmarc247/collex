# hud-motion Specification

## Purpose

Define how HUD panels enter, move and leave the screen during play.

## Requirements

### Requirement: Panel entrance
Opening any dialog SHALL run a kinetic reveal on the dialog (opacity 0 to 1 over 0.18 s; header tracking 0.26em to 0.14em over 0.24 s; up to 8 menu buttons rising 6 px over 0.18 s with 0.025 s stagger) and an entrance on its body (a top-down clip reveal plus a 6 px rise over 0.18 s, never animating opacity). The panel SHALL already be shown and interactive when the motion starts. Closing a panel SHALL stop its body motion and clear its inline styles.

#### Scenario: Interactive at once
- **WHEN** a dialog opens
- **THEN** the dialog is visible and focusable on the same frame, before the motion ends

#### Scenario: Rapid toggling
- **WHEN** a dialog is opened, closed and opened again within 0.1 s
- **THEN** earlier tweens are stopped and only one entrance runs, leaving no stray inline styles when done

### Requirement: Title screen choreography
The title screen SHALL reveal in sequence: wave glyph (0.55 s from 0.04 s), the logo split into characters with 0.045 s stagger and a blur clearing over 0.72 s (from 0.1 s), the tagline with tracking 0.38em to 0.18em (from 0.28 s), the menu buttons sliding in 12 px with 0.065 s stagger (from 0.36 s), then the footer lines.

#### Scenario: Logo split
- **WHEN** the title screen is revealed
- **THEN** the logo text is split once into one span per character and keeps an aria-label with the full text

### Requirement: Place banner and streak pulse
A change of place name or depth SHALL play a banner entrance (0.55 s fall-in of 10 px, name tracking 0.44em to 0.2em over 0.72 s, depth line fading in over 0.45 s). A kill streak that grows to 3 or more SHALL pulse its counter (scale 1.24 to 1 and brightness 1.35 to 1 over 0.32 s). The streak counter SHALL be visible from 3 and marked hot from 10.

#### Scenario: Banner on zone change
- **WHEN** the place changes from the hub to a sector
- **THEN** the banner entrance plays once

#### Scenario: Streak below 3
- **WHEN** the streak rises from 1 to 2
- **THEN** the counter stays hidden and no pulse plays

### Requirement: Character motion

A spawn pop-in SHALL start at 0.65 times the target scale in x and z and 1.2 in y and settle over 280 ms. This motion and the hit squash of `feedback-effects` SHALL change only the render object, never simulation state.

#### Scenario: Spawn

- **WHEN** an enemy spawns while motion is allowed
- **THEN** its root scale starts at 0.65, 1.2 and 0.65 times the target and settles within 280 ms, and the simulation snapshot is unaffected

### Requirement: Scalar tween helper
The motion module SHALL offer a tween for any number (duration in seconds, the curve [0.16, 1, 0.3, 1]) that jumps straight to the end value when motion is skipped.

#### Scenario: Skipped
- **WHEN** a scalar tween is started in test mode
- **THEN** the callback receives the end value once and no frames run

### Requirement: Rolling counters

The counters for health, Scrip, XP, compliance and friction SHALL roll to a new value and SHALL change only the shown text. In test mode and with reduced motion they SHALL show the new value at once.

#### Scenario: Scrip changes

- **WHEN** Scrip rises while motion is allowed
- **THEN** the shown number rolls up to the new value and the HUD store holds the new value from the start

#### Scenario: Motion skipped

- **WHEN** Scrip rises in test mode or with reduced motion
- **THEN** the exact new value shows at once

### Requirement: Test mode and reduced motion
In test mode (`?test=1`) all interface and character motion SHALL be skipped so that screenshots are deterministic. The panel entrance and the screen motion SHALL also be skipped when the HUD root has the reduced-motion class (the in-game setting) or the OS prefers reduced motion. The kinetic dialog, title, banner and streak motions SHALL be skipped for test mode and the OS preference.

#### Scenario: Test mode
- **WHEN** a dialog opens with `?test=1`
- **THEN** no motion starts and the started-count test hook stays 0

#### Scenario: Setting on
- **WHEN** the reduced-motion setting is on and a dialog opens
- **THEN** the body entrance does not run

#### Scenario: Screen motion off
- **WHEN** the reduced-motion setting is on and a menu opens and closes
- **THEN** it appears and disappears at once, with no animation on the panel or the layer behind it

### Requirement: Screen motion
Every menu, dialog, service panel, conversation and full-screen map SHALL open out of a thin line of light that widens from the centre and then opens vertically, within 160 ms, and SHALL collapse the same way in reverse within 110 ms. The dark layer behind it SHALL fade over the same times. The line SHALL be lit only while the panel is a thin line, so that no large area flashes.

#### Scenario: Menu opens
- **WHEN** a menu opens while motion is allowed
- **THEN** it unfolds from a thin line to its full size within 160 ms and is focusable from the first frame

#### Scenario: Title screen
- **WHEN** the title screen appears and later closes
- **THEN** it appears with its own choreography and closes with the shared collapse

### Requirement: Swappable screen motion
The look of the screen motion SHALL be one named style that can be replaced in one place, without a change to any menu. Every style SHALL open within 200 ms and close within 150 ms and SHALL follow the reduced-motion rules. The default style SHALL be the line of light; the address parameter `motion` SHALL try another known style, and an unknown name SHALL keep the default.

#### Scenario: Other style
- **WHEN** the active style is changed to the fade
- **THEN** every panel opens and closes with the fade, still closes at once for the game, and shows no line of light

#### Scenario: Style from the address
- **WHEN** the address contains `motion=fade`, an unknown style or no style
- **THEN** the fade, the line and the line are used

### Requirement: Closing is motion only
A closing panel SHALL count as closed from the first frame: it gives the focus back and takes neither pointer input nor key presses while it collapses.

#### Scenario: Menu closes
- **WHEN** a menu closes while motion is allowed
- **THEN** it is closed for the game at once, stays on screen while it collapses, takes no pointer input, and is gone after 110 ms

#### Scenario: Reopened while closing
- **WHEN** a menu is opened again before its closing motion has ended
- **THEN** it is shown and interactive at once and only the opening motion runs
