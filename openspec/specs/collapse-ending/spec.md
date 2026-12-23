# collapse-ending Specification

## Purpose

The Collapse that follows a refusal ending: its trigger, timeline, camera, sound and prompt, and the fixed-clock checkpoints that tests hold it to.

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
During the snap the post collapse value SHALL be 1 and the snap value rise from 0 to 1; afterwards the screen SHALL be fully black (snap value 1) for the hold, and the HUD overlay SHALL show an opaque black layer in the phases hold and prompt.

#### Scenario: Hold
- **WHEN** the phase is hold
- **THEN** the black overlay is visible and the prompt button is hidden

#### Scenario: Running
- **WHEN** the phase is running
- **THEN** the overlay is hidden, and of the HUD only the subtitles are visible

### Requirement: Prompt to start again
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

### Requirement: The collapse is testable with an injected clock
The Collapse controller SHALL be driven only by the `dt` passed to `update`, so that a test can run it with a fixed dt of 1/60 s and assert the values below at fixed frame numbers, with stub objects for the camera and the post controls. It SHALL not read wall-clock time.

#### Scenario: Run without a browser
- **WHEN** a unit test creates a controller, calls `start()` and then `update(1/60, camera, controls, focus)` for 3600 frames with stubs
- **THEN** no error is thrown and no call touches `performance.now` or `Date.now`

#### Scenario: Idle does nothing
- **WHEN** `update` is called 600 times without `start()`
- **THEN** the phase is `idle` and the controls are unchanged

### Requirement: Checkpoints
At each frame below the test SHALL assert the phase and the controls, using the numbers of this spec. Because `elapsed` is a sum of 1/60 s steps, a phase change MAY appear one frame later than the table says; the test SHALL accept a change on the frame listed in the reference below or the next, and never earlier.

#### Scenario: Pullback end
- **WHEN** 720 frames have run
- **THEN** the phase is `running` and `camera.fov` is 62 or more

#### Scenario: Run end
- **WHEN** 2880 frames have run
- **THEN** `camera.fov` is 168 and `controls.collapse` is 1

#### Scenario: Hold begins
- **WHEN** 2913 frames have run
- **THEN** the phase is `hold` and `controls.collapseSnap` is 1

#### Scenario: Prompt at 59.55 s
- **WHEN** 3572 frames have run, and then one more
- **THEN** the phase is `hold` after 3572 and `prompt` after 3573

#### Reference: Checkpoints

| Frame (1/60 s) | Time | Phase | Assert |
|---|---|---|---|
| 1 | 0.017 s | running | `controls.collapse` about 0.0003 (1/2880), `collapseSnap` 0 |
| 720 | 12 s | running | pull term 1, `camera.fov` 62 or more |
| 1500 | 25 s | running | inversion done, `camera.fov` about 46 + 16 + 74 = 136 |
| 2880 | 48 s | running to snap | `camera.fov` 168 (46 + 16 + 74 + 32), `controls.collapse` 1 |
| 2913 | 48.55 s | hold | `collapseSnap` 1, `collapse` 0 |
| 3572 | 59.53 s | hold | prompt not yet shown |
| 3573 | 59.55 s | prompt | the prompt is shown |

### Requirement: Audio checkpoints with a fake context
The test SHALL replace `AudioContext` with a recording fake and assert: at start two oscillators exist (28 Hz sawtooth and 180 Hz sine); the master gain target at progress p is 0.08 + 0.32 p; at 85 percent of the snap (frame 2880 + 28) both oscillators have stopped and the context is closed; and no audio node is created after the snap.

#### Scenario: Halfway gain
- **WHEN** 1440 frames have run (p = 0.5)
- **THEN** the master gain target is 0.24

#### Scenario: Sweep value
- **WHEN** p is 0.5
- **THEN** the sine frequency is 180 x (14200 / 180)^(0.25) = 536 Hz within 1 Hz

#### Scenario: Hard mute
- **WHEN** the snap passes 85 percent (frame 2908)
- **THEN** both oscillators are stopped and `close()` was called once

### Requirement: Browser run of the whole sequence
A browser test SHALL load `/?test=1&collapse=1&forceWebGL=1`, advance the sequence with the test hook (`step(n)` and `frame()`) without waiting wall-clock time, and assert the HUD at the same checkpoints: the black overlay hidden while running, visible from the hold, and the `[START NEW TAKE]` button visible only in `prompt`, doing nothing when clicked in test mode.

#### Scenario: Overlay in hold
- **WHEN** the sequence has advanced to 50 s
- **THEN** the black overlay is visible and the prompt button is hidden

#### Scenario: Prompt click in test mode
- **WHEN** the sequence is at 60 s and the button is clicked
- **THEN** the page does not reload and `__game.error` is null

#### Scenario: Input captured
- **WHEN** an attack click is sent while the phase is `running`
- **THEN** `snapshot()` shows no attack and no move
