# hud-motion Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Panel entrance
Opening any dialog SHALL run a kinetic reveal on the dialog (opacity 0 to 1, rise of 8 px, scale 0.99 to 1 over 0.32 s; header tracking 0.32em to 0.14em over 0.44 s; up to 8 menu buttons rising 8 px over 0.36 s with 0.045 s stagger) and an entrance on its body (a top-down clip reveal plus a 6 px rise over 0.2 s, never animating opacity). The panel SHALL already be shown and interactive when the motion starts. Closing a panel SHALL stop its body motion and clear its inline styles.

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
A hit on an enemy rig SHALL squash and stretch its root scale and settle back (amplitude 0.11 and 150 ms, or 0.18 and 220 ms on a critical hit, ease outExpo). A spawn pop-in SHALL start at 0.65 times the target scale in x and z and 1.2 in y and settle over 280 ms. These motions SHALL change only the render object, never simulation state.

#### Scenario: Crit squash
- **WHEN** a critical hit lands on an enemy
- **THEN** the root scale pulses by 18 percent over 220 ms and returns to its base scale

#### Scenario: Normal hit
- **WHEN** a normal hit lands
- **THEN** the pulse is 11 percent over 150 ms

### Requirement: Scalar tween helper
The motion module SHALL offer a tween for any number (duration in seconds, the curve [0.16, 1, 0.3, 1]) that jumps straight to the end value when motion is skipped.

#### Scenario: Skipped
- **WHEN** a scalar tween is started in test mode
- **THEN** the callback receives the end value once and no frames run

### Requirement: Test mode and reduced motion
In test mode (`?test=1`) all interface and character motion SHALL be skipped so that screenshots are deterministic. The panel entrance SHALL also be skipped when the HUD root has the reduced-motion class (the in-game setting) or the OS prefers reduced motion. The kinetic dialog, title, banner and streak motions SHALL be skipped for test mode and the OS preference.

#### Scenario: Test mode
- **WHEN** a dialog opens with `?test=1`
- **THEN** no motion starts and the started-count test hook stays 0

#### Scenario: Setting on
- **WHEN** the reduced-motion setting is on and a dialog opens
- **THEN** the body entrance does not run
