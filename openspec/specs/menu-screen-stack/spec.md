# menu-screen-stack Specification

## Purpose

Keep the menus in one stack that owns focus, Escape and the pause of the simulation. The overlay machine (`xstate-overlay-machines`) chooses the panel that lies on top of the title, pause or death screen or of the running game.

## Requirements

### Requirement: One screen stack
The title, pause and death screens, every overlay of `xstate-overlay-machines` and the confirm screens SHALL be held in one stack of screen ids. The stack SHALL offer `push(id)`, `pop()`, `replace(id)` and `clear()` as pure functions of the stack value. The stack depth SHALL be at most 4, and pushing an id that is already in the stack SHALL move nothing and leave the stack as it was.

#### Scenario: Push and pop
- **WHEN** the stack is `[title]`, `push('settings')` runs, then `pop()` runs
- **THEN** the stack is `[title, settings]` after the push and `[title]` after the pop

#### Scenario: Duplicate push is ignored
- **WHEN** the stack is `[pause, settings]` and `push('settings')` runs
- **THEN** the stack is still `[pause, settings]`

#### Scenario: Depth limit
- **WHEN** the stack holds `[pause, settings, confirm, confirm2]` (4 entries) and a fifth id is pushed
- **THEN** the stack is unchanged and no error is thrown

#### Scenario: Replace
- **WHEN** the stack is `[pause, settings]` and `replace('inventory')` runs
- **THEN** the stack is `[pause, inventory]`

#### Scenario: Flow change clears
- **WHEN** the app flow changes from `paused` to `playing` while the stack is `[pause, settings]`
- **THEN** the stack is empty

### Requirement: Only the top screen is interactive
While the stack is not empty, exactly one screen SHALL be the top. Every screen below it SHALL be hidden from assistive technology and unreachable by keyboard and pointer (`inert`), and drawn at 40 percent of its brightness. A scrim of `#000000` at 72 percent opacity SHALL cover the game view.

#### Scenario: Screen below is inert
- **WHEN** settings is pushed over the pause screen
- **THEN** the pause screen element has the `inert` attribute, and `document.activeElement` is inside the settings screen

#### Scenario: Scrim only while a screen is open
- **WHEN** the stack becomes empty
- **THEN** the scrim is hidden and the game view receives pointer input again

### Requirement: Escape pops one screen
Pressing Escape SHALL pop exactly the top screen, once per key press, unless the top screen is a root screen. The title screen SHALL be a root screen that Escape does not close. The pause screen SHALL be a root screen whose Escape resumes play. The dead screen SHALL ignore Escape.

#### Scenario: Escape closes the top screen only
- **WHEN** the stack is `[pause, settings]` and Escape is pressed once
- **THEN** the stack is `[pause]`

#### Scenario: Escape resumes from pause
- **WHEN** the stack is `[pause]` and Escape is pressed
- **THEN** the stack is empty and the app flow is `playing`

#### Scenario: Escape on title does nothing
- **WHEN** the stack is `[title]` and Escape is pressed
- **THEN** the stack is `[title]`

#### Scenario: Held key does not pop twice
- **WHEN** Escape is held with `repeat` events for 1 s while the stack is `[pause, settings, confirm]`
- **THEN** only one screen is popped

### Requirement: Focus trap and return of focus
The top screen SHALL take focus when pushed (its first enabled control, or the control it names as default). Tab and Shift+Tab SHALL cycle inside the top screen only. When a screen pops, focus SHALL return to the element that had focus when it was pushed, if that element is still in the document and enabled, otherwise to the first enabled control of the new top screen.

#### Scenario: Focus enters on push
- **WHEN** settings is pushed
- **THEN** within 1 frame `document.activeElement` is the first enabled control of settings

#### Scenario: Tab does not leave
- **WHEN** focus is on the last control of settings and Tab is pressed
- **THEN** focus moves to the first control of settings

#### Scenario: Focus returns to the opener
- **WHEN** the Settings button on the pause screen is activated and settings is then popped
- **THEN** `document.activeElement` is the Settings button of the pause screen

#### Scenario: Opener is gone
- **WHEN** the element that opened a screen is removed while the screen is open and the screen pops
- **THEN** focus moves to the first enabled control of the screen below and does not fall back to `body`

### Requirement: Keyboard and gamepad navigation
Inside the top screen, ArrowDown, ArrowUp, Home, End and Enter SHALL move focus and activate as on a native menu. On a gamepad the D-pad and the left stick SHALL move focus, button A (index 0) SHALL activate and button B (index 1) SHALL pop the top screen like Escape. Held direction input SHALL repeat after 350 ms and then every 110 ms; a stick SHALL count as a direction past 0.5 deflection.

#### Scenario: Pad moves focus
- **WHEN** the pause screen is open, focus is on its first button and the D-pad down edge arrives
- **THEN** focus moves to the second button

#### Scenario: Pad repeat timing
- **WHEN** the D-pad down stays held for 700 ms
- **THEN** focus has moved 5 steps in all, at 0, 350, 460, 570 and 680 ms

#### Scenario: Pad back
- **WHEN** button B is pressed while the stack is `[pause, settings]`
- **THEN** the stack is `[pause]`

#### Scenario: Stick below threshold
- **WHEN** the left stick is at 0.4 deflection downward
- **THEN** focus does not move

#### Scenario: Game actions do not leak
- **WHEN** a screen is open and the pad's A button or the keyboard's Enter is pressed
- **THEN** the simulation receives no `attack` or `interact` action from that press

### Requirement: Screens are data with callbacks
A screen SHALL be registered as `{ id, root, pausesSim, rootless }` plus callbacks given at creation. A screen module SHALL NOT import another screen module. Opening one screen from another SHALL go through the stack (`push(id)`).

#### Scenario: Opening settings from pause
- **WHEN** the pause screen's settings button is activated
- **THEN** the pause module calls the callback it was given, and the stack becomes `[pause, settings]`

#### Scenario: No cross imports
- **WHEN** the dependency rules are checked
- **THEN** no file under `src/game/hud/` that defines a screen imports another screen-defining file

### Requirement: Simulation pause follows the stack
The simulation SHALL be paused while any screen with `pausesSim: true` is in the stack. `pause`, `settings`, `dead`, `confirm` and `title` SHALL pause. The panels that open during play, such as `inventory`, `station`, `localMap`, `worldMap` and `debug`, SHALL NOT.

#### Scenario: Pause pauses
- **WHEN** the stack is `[pause, settings]`
- **THEN** the simulation step count does not advance over 60 frames

#### Scenario: Last pausing screen leaves
- **WHEN** the stack goes from `[pause]` to empty
- **THEN** the simulation advances again on the next frame

### Requirement: Focus does not wait for motion
A push or a pop SHALL use the screen motion and the times of `hud-motion`. Under reduced motion and in test mode (`?test=1`) a push or pop SHALL take effect in the same frame, with no animation frame pending. A pop SHALL never wait for an animation before returning focus.

#### Scenario: Normal motion budget
- **WHEN** a screen is pushed with reduced motion off
- **THEN** focus is in the screen from the first frame

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and a screen is pushed
- **THEN** the screen is visible, focused and fully opaque in the same frame

### Requirement: Look limits
Every screen on the stack SHALL keep the game's tech-glitch interface look with restrained accents: a `#000000` panel, 1 px hairline borders, at most one accent colour per screen on a 2 px rail, a 2 px focus ring in the focus colour of the skin (`ui-color-roles`), no `box-shadow`, no `border-radius`, no gradient and no more than 2 accent-coloured elements in the resting state of one screen apart from the focus ring.

#### Scenario: Focus ring
- **WHEN** a control in the top screen has keyboard focus
- **THEN** its computed outline is 2 px solid in the `--ui-border-focus` colour of the skin

#### Scenario: No glow
- **WHEN** the computed styles of every screen root and every button inside the stack are read
- **THEN** `box-shadow` is `none` and `border-radius` is `0px`
