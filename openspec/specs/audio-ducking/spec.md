# audio-ducking Specification

## Purpose

Keep menu dialogue and cues audible by lowering gameplay audio while menus are open.

## Requirements

### Requirement: What counts as a menu
The menu flag of the audio mix SHALL be true whenever the HUD captures game input or the flow state is not playing: title, pause, death, any open panel (`xstate-overlay-machines`), a text field with focus and the Collapse.

#### Scenario: Inventory
- **WHEN** the inventory is open during play
- **THEN** the menu flag is true

#### Scenario: Plain play
- **WHEN** the flow is playing and no panel is open
- **THEN** the menu flag is false

### Requirement: Duck level and speed
When the menu flag changes, the ambience gain SHALL move to 0.6 of its level (or back to 1) with a time constant of 0.3 s; the level is 0.22 times the ambience volume times the duck factor.

#### Scenario: Open and close
- **WHEN** the pause menu opens with ambience volume 1
- **THEN** the ambience bus target is 0.22 x 0.6 = 0.132, reached smoothly

#### Scenario: Volume change while ducked
- **WHEN** the ambience volume is changed while a menu is open
- **THEN** the gain jumps at once to the new volume times 0.6

### Requirement: Only ambience is ducked
The duck SHALL change the ambience bus and its reverb and delay sends only; effects, UI sounds and the master gain SHALL stay unchanged.

#### Scenario: Menu click
- **WHEN** a button is clicked in a menu
- **THEN** the UI sound plays at normal level

#### Scenario: Master
- **WHEN** a menu opens
- **THEN** the master gain is unchanged

### Requirement: Suspend rules and sleeping engine
While paused (page hidden, or the Collapse before its prompt), the engine SHALL ignore update, handle and ui calls and the context SHALL be suspended; unlocking SHALL NOT resume a paused context. Before the first click or key press the context SHALL stay suspended and the engine SHALL ignore updates.

#### Scenario: Hidden tab
- **WHEN** the page becomes hidden
- **THEN** setPaused(true) suspends the context, calls to ui() do nothing, and play pauses unless in test mode

#### Scenario: Before unlock
- **WHEN** the page has loaded but nobody has clicked
- **THEN** the context is suspended and update() does nothing

#### Scenario: Prompt after the Collapse
- **WHEN** the `[START NEW TAKE]` prompt appears while the page is visible
- **THEN** the context resumes once with effects and ambience at zero and master unchanged

### Requirement: Unlock moments

The audio context SHALL be unlocked by the first click, touch or key press anywhere, on the title screen too, and when a character starts or resumes play. In test mode only the game's own input SHALL unlock it.

#### Scenario: Click on title

- **WHEN** the player clicks anywhere on the title screen
- **THEN** unlock() runs and the context resumes

#### Scenario: Start from a slot

- **WHEN** a character starts or resumes play
- **THEN** unlock() runs if the context was still suspended

### Requirement: Hub soundscape follows the sliders
The spatial soundscape of Outpost-04 SHALL scale with the Master and Ambience sliders, at its loudness ceiling when both are at their defaults (0.8).

#### Scenario: Half Master
- **WHEN** Master is 0.4 in Outpost-04
- **THEN** the soundscape plays at half its default gain

#### Scenario: Ambience off
- **WHEN** Ambience is 0 and Effects is not
- **THEN** the soundscape is silent

### Requirement: Audio is released
Audio SHALL NOT be left open or restarted by a disposed part.

#### Scenario: Boot stops early
- **WHEN** the boot stops before the engine has taken the loader's audio context
- **THEN** that context is closed

#### Scenario: Disposed during unlock
- **WHEN** the hub soundscape is disposed while it unlocks
- **THEN** it stays locked
