# collapse-ending Specification

## Purpose

Coordinate the Collapse sequence with the ending the player chose.

## Requirements

### Requirement: Collapse trigger
The Collapse SHALL start once, when the story's ending variable has become quiet, courtesy or audit and the conversation that ended there is closed (in `wet_room_finale`, after another 120 simulation steps of hexadecimal HUD text and 60 steps showing only the cursor `>`), or on request from the debug view, or from `?collapse=1`; the ending renewal SHALL NOT start it, and a Collapse already running SHALL NOT restart.

#### Scenario: Audit ending
- **WHEN** the narrator reports ending "audit", its conversation is closed outside the finale and the Collapse is idle
- **THEN** the Collapse starts running

#### Scenario: Renewal
- **WHEN** the narrator reports ending "renewal"
- **THEN** the Collapse stays idle

### Requirement: Collapse timeline
The Collapse SHALL run 48 s as phase running, then a 0.55 s snap, then an 11 s hold, then phase prompt; the phase value SHALL be idle, running, hold or prompt, with hold and prompt starting 48.55 s and 59.55 s after the start.

#### Scenario: Times
- **WHEN** 48.55 s have passed
- **THEN** the phase is hold

#### Scenario: Prompt
- **WHEN** 59.55 s have passed
- **THEN** the phase is prompt

### Requirement: Camera during the Collapse
During the first 48 s the camera SHALL leave the player's control: it pulls back over 12 s (distance 21 growing to 76 and height 18 growing to 82), the field of view SHALL go from 46 degrees by +16 (pullback), +74 (inversion, 12 to 25 s) and +32 (corridor, 25 to 48 s), and the camera SHALL swirl around the player at 0.18 rad/s rising by 0.9 during the corridor.

#### Scenario: End of pullback
- **WHEN** 12 s have passed
- **THEN** the pull term is 1 and the field of view is at least 62 degrees

#### Scenario: End of run
- **WHEN** 48 s have passed
- **THEN** the field of view is 168 degrees and the post collapse value reaches 1

### Requirement: Snap and blackness
During the snap the post collapse value SHALL be 1 and the snap value rise from 0 to 1; afterwards the screen SHALL be fully black (fade 1) for the hold, and the HUD overlay SHALL show an opaque black layer in the phases hold and prompt.

#### Scenario: Hold
- **WHEN** the phase is hold
- **THEN** the black overlay is visible and the prompt button is hidden

#### Scenario: Running
- **WHEN** the phase is running
- **THEN** the overlay is hidden, and of the HUD only the subtitles are visible

### Requirement: Start new take prompt
In the phase prompt a button "[START NEW TAKE]" SHALL appear; clicking it SHALL reload the page, and in test mode it SHALL do nothing.

#### Scenario: Click
- **WHEN** the button is clicked outside test mode
- **THEN** the page reloads and the title screen returns

#### Scenario: Test mode
- **WHEN** the button is clicked in test mode
- **THEN** nothing happens

### Requirement: Collapse audio
The Collapse SHALL play its own audio context: a 28 Hz sawtooth rumble (low-passed at 65 Hz) and a sine sweep from 180 Hz to 14,200 Hz following freq = 180 x (14200/180)^(p squared), at master gain 0.08 plus 0.32 p, where p is progress; at 85 percent of the snap it SHALL be muted hard and closed, and game audio SHALL be paused from the Collapse start until the prompt, where only the owner's `refused` loop may play.

#### Scenario: Halfway
- **WHEN** progress p is 0.5
- **THEN** the master gain target is 0.24 and the sweep is at about 180 x 78.9^0.25 = 536 Hz

#### Scenario: Snap
- **WHEN** the snap passes 85 percent
- **THEN** both oscillators stop and the context closes

### Requirement: Echo barks
While the Collapse runs, the narrator's collapse lines SHALL be shown as barks (subtitles), only for the endings quiet, courtesy and audit.

#### Scenario: Audit echo
- **WHEN** the ending is audit and the Collapse runs
- **THEN** lines of the bark_collapse knot appear as barks

#### Scenario: Renewal
- **WHEN** the ending is renewal
- **THEN** collapse() returns no lines

### Requirement: Input during the Collapse
While any Collapse phase other than idle is active, the HUD SHALL capture game input, and the pause and gameplay keys SHALL NOT act.

#### Scenario: Attack click
- **WHEN** the player clicks during the Collapse
- **THEN** no attack or move action is sent

#### Scenario: Idle
- **WHEN** the phase is idle
- **THEN** input is not captured by the Collapse
