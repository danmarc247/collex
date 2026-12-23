# collapse-sequence-test Specification

## Purpose

TBD - created by archiving change act4-finale. Update Purpose after archive.

## Requirements

### Requirement: The collapse is testable with an injected clock
The Collapse controller SHALL be driven only by the `dt` passed to `update`, so that a test can run it with a fixed dt of 1/60 s and assert the values below at fixed frame numbers, with stub objects for the camera and the post controls. It SHALL not read wall-clock time.

#### Scenario: Run without a browser
- **WHEN** a unit test creates a controller, calls `start()` and then `update(1/60, camera, controls, focus)` for 3600 frames with stubs
- **THEN** no error is thrown and no call touches `performance.now` or `Date.now`

#### Scenario: Idle does nothing
- **WHEN** `update` is called 600 times without `start()`
- **THEN** the phase is `idle` and the controls are unchanged

### Requirement: Checkpoints
At each frame below the test SHALL assert the phase and the controls, using the numbers of `as-built-baseline/collapse-ending`. Because `elapsed` is a sum of 1/60 s steps, a phase change MAY appear one frame later than the table says; the test SHALL accept a change on the frame listed in the reference below or the next, and never earlier.

#### Scenario: Pullback end
- **WHEN** 720 frames have run
- **THEN** the phase is `running` and `camera.fov` is 62 or more

#### Scenario: Run end
- **WHEN** 2880 frames have run
- **THEN** `camera.fov` is 168 and `controls.collapse` is 1

#### Scenario: Hold begins
- **WHEN** 2913 frames have run
- **THEN** the phase is `hold` and `controls.fade` is 1

#### Scenario: Prompt at 59.55 s
- **WHEN** 3572 frames have run, and then one more
- **THEN** the phase is `hold` after 3572 and `prompt` after 3573

#### Reference: Checkpoints

| Frame (1/60 s) | Time | Phase | Assert |
|---|---|---|---|
| 1 | 0.017 s | running | `controls.collapse` about 0.0003 (1/2880), fade 0 |
| 720 | 12 s | running | pull term 1, `camera.fov` 62 or more |
| 1500 | 25 s | running | inversion done, `camera.fov` about 46 + 16 + 74 = 136 |
| 2880 | 48 s | running to snap | `camera.fov` 168 (46 + 16 + 74 + 32), `controls.collapse` 1 |
| 2913 | 48.55 s | hold | `collapseSnap` 1, `fade` 1 |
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
