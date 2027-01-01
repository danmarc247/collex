# hud-motion Specification

## Purpose

Define how HUD panels enter, move and leave the screen during play.

## Requirements

### Requirement: Panel entrance
A panel that opens SHALL come from the edge it belongs to, 24 px away, and up to nine blocks of its content SHALL follow each other by 10 ms each, rising 8 px and fading in over 160 ms. Everything SHALL end within 280 ms. Only position, size and opacity SHALL be animated, so that no frame needs a layout. The panel SHALL already be shown and interactive when the motion starts. Closing a panel SHALL end every movement in it at its final state and remove every helper element.

#### Scenario: Interactive at once
- **WHEN** a dialog opens
- **THEN** the dialog is visible and focusable on the same frame, before the motion ends

#### Scenario: Rapid toggling
- **WHEN** a dialog is opened, closed and opened again within 0.1 s
- **THEN** earlier movements are ended and only one entrance runs, leaving no stray inline styles when done

### Requirement: Title screen choreography
The title screen SHALL reveal in sequence: wave glyph (0.55 s from 0.04 s), the logo split into characters with 0.045 s stagger and a blur clearing over 0.72 s (from 0.1 s), the tagline with tracking 0.38em to 0.18em (from 0.28 s), the menu buttons sliding in 12 px with 0.065 s stagger (from 0.36 s), then the footer lines.

#### Scenario: Logo split
- **WHEN** the title screen is revealed
- **THEN** the logo text is split once into one span per character and keeps an aria-label with the full text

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
In test mode (`?test=1`) all interface and character motion SHALL be skipped so that screenshots are deterministic. The panel entrance, the screen motion and every movement of a menu SHALL also be skipped when the HUD root has the reduced-motion class (the in-game setting) or the OS prefers reduced motion. The title, banner and streak motions SHALL be skipped for test mode and the OS preference.

#### Scenario: Test mode
- **WHEN** a dialog opens with `?test=1`
- **THEN** no motion starts and the started-count test hook stays 0

#### Scenario: Setting on
- **WHEN** the reduced-motion setting is on and a dialog opens
- **THEN** no part of the dialog moves

#### Scenario: Screen motion off
- **WHEN** the reduced-motion setting is on and a menu opens and closes
- **THEN** it appears and disappears at once, with no animation on the panel or the layer behind it

### Requirement: Screen motion
Every menu, dialog, service panel, conversation and full-screen map SHALL open from the edge it belongs to within 200 ms and SHALL go back there within 120 ms: menus of the flow and the world atlas from the top, what the action dock opens and conversations from below, counters of the outpost and the local map from the right. The dark layer behind it SHALL fade over the same times. When another panel opens, the first SHALL be gone at once without a closing motion.

#### Scenario: Menu opens
- **WHEN** a menu opens while motion is allowed
- **THEN** it moves in from its edge within 200 ms and is focusable from the first frame

#### Scenario: Title screen
- **WHEN** the title screen appears and later closes
- **THEN** it appears with its own choreography and closes with the shared motion

### Requirement: Swappable screen motion
The look of the screen motion SHALL be one named style that can be replaced in one place, without a change to any menu. Every style SHALL open within 200 ms and close within 150 ms and SHALL follow the reduced-motion rules. The default style SHALL be the edge; the address parameter `motion` SHALL try another known style, and an unknown name SHALL keep the default. *Reduce flashing* SHALL use the fade and SHALL leave out every tint of a changed value.

#### Scenario: Other style
- **WHEN** the active style is changed to the fade
- **THEN** every panel opens and closes with the fade, still closes at once for the game, and no panel travels

#### Scenario: Style from the address
- **WHEN** the address contains `motion=fade`, an unknown style or no style
- **THEN** the fade, the edge and the edge are used

### Requirement: Closing is motion only
A closing panel SHALL count as closed from the first frame: it gives the focus back and takes neither pointer input nor key presses while it leaves.

#### Scenario: Menu closes
- **WHEN** a menu closes while motion is allowed and nothing else opens
- **THEN** it is closed for the game at once, stays on screen while it leaves, takes no pointer input, and is gone after 120 ms

#### Scenario: Reopened while closing
- **WHEN** a menu is opened again before its closing motion has ended
- **THEN** it is shown and interactive at once and only the opening motion runs

### Requirement: Place banner entrance
A change of place name or depth SHALL play a banner entrance (0.55 s fall-in of 10 px, name tracking 0.44em to 0.2em over 0.72 s, depth line fading in over 0.45 s).

#### Scenario: Banner on zone change
- **WHEN** the place changes from the hub to a sector
- **THEN** the banner entrance plays once
