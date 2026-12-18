## ADDED Requirements

### Requirement: Hangar-00 stage
The game SHALL have a hand-built scene `hangar` (Hangar-00, "The Wet Room"): a 35 x 35 m hall of flooded floor with a 5 x 5 m plywood dais in the centre, a small office chair on the dais, three floodlight stands, gantry scaffolds and plywood flats along the walls, no stations and no exit. Twelve actors (three enforcers, six stand-ins, two heretics, one runner) SHALL stand on a ring of about 5.5 m around the chair, in one pack, asleep, out of wake range of the player's start at the south edge. The layout SHALL be the same for every seed. The scene SHALL be reachable directly with `?scene=hangar`, and from the hub gate by the command `travel` to `hangar`; the simulation accepts that travel at the gate, and the HUD offers the button (`HANGAR-00 // THE WET ROOM`) only once the story has told chapter 15 (the chapter told at the gate). The pause menu's way back to the hub SHALL work from the hangar.

#### Scenario: Hangar-00 is a valid hand-built flooded hall
- **WHEN** `buildLevel('hangar', 7, 0)` is built
- **THEN** it passes `validateLevel`, has theme `hangar`, 12 spawns, an office chair on plywood at the centre cell, flooded floor elsewhere, only `flooded` zones, no stations, and the same tiles as with seed 99

#### Scenario: The scene starts with the actors asleep and no exit
- **WHEN** a simulation is created with scene `hangar`
- **THEN** the run scene is `hangar`, `exitOpen` is false and all 12 enemies are asleep

#### Scenario: The hub gate leads to the hangar
- **WHEN** a `travel` to `hangar` is sent away from the gate, then again next to the gate, then a `travel` to `hub`
- **THEN** the first is refused, the second loads the hangar with a fresh stage state, and the third returns to the hub

#### Scenario: Hangar-00 boots on the low tier within budget
- **WHEN** `/?test=1&seed=7&scene=hangar&forceWebGL=1&quality=low` boots and runs 31 steps
- **THEN** there is no error, the snapshot shows scene `hangar` with 12 enemies, and one frame stays within 150 draw calls and 200,000 triangles

### Requirement: The Ensemble and the Unscripted Silence
The stage SHALL be run by a deterministic system (`src/sim/systems/stage.ts`) counted in steps. Phase 1: 90 steps after entering, every actor SHALL wake together (one `wake` event per pack) and the bark `Roll the tape!` SHALL be emitted; the actors then attack as ordinary enemies. Phase 2: from the step after the cue, every step in which the player neither holds attack nor is in the attack state SHALL add one to a quiet count; an attack SHALL reset it to 0, and so SHALL a dead player. From 120 quiet steps the actors SHALL stop walking and wait (running strikes finish). At 480 quiet steps (8 seconds) the event `collapse` (with the player's position and the tick) SHALL be emitted, exactly once per visit, and the actors SHALL stay frozen for the rest of the visit.

#### Scenario: Phase 1: on the cue all twelve actors wake and attack
- **WHEN** a hangar simulation runs 150 steps with no input
- **THEN** a `wake` event is emitted on tick 90 with the bark `Roll the tape!`, all 12 actors are awake and some chase or wind up

#### Scenario: Phase 2: eight quiet seconds emit the collapse event exactly once
- **WHEN** an invulnerable player stands still in the hangar for 1,470 steps
- **THEN** exactly one `collapse` event is emitted, on tick 570 (90 + 480)

#### Scenario: Waiting actors lower their props while the player stays quiet
- **WHEN** the player makes no attack for 300 steps after the cue, and again after the collapse
- **THEN** every actor is idle

#### Scenario: An attack resets the quiet count and delays the collapse
- **WHEN** the player attacks once on step 390 and is quiet otherwise
- **THEN** the quiet count is 0 after that step and the one `collapse` comes no earlier than step 870

#### Scenario: No collapse while the player keeps attacking
- **WHEN** the player holds attack for 870 steps
- **THEN** no `collapse` event is emitted and the quiet count is 0

#### Scenario: A dead player does not count toward the quiet window
- **WHEN** the player dies 10 steps after the cue and the simulation runs 540 more steps
- **THEN** no `collapse` event is emitted

#### Scenario: The collapse trigger is deterministic per seed and input list
- **WHEN** two hangar simulations with seed 3 run the same inputs for 600 steps
- **THEN** their event logs (tick and type) are equal

### Requirement: The Collapse sequence
On the `collapse` event the game SHALL run the Collapse in real time, without video, from `src/game/collapse.ts`, as a pure timeline of seconds since the event: in test mode the seconds SHALL be stepped time (ticks since the event times 1/60), otherwise the frame time while the flow is `playing`. Player input SHALL be ignored while it runs. The timeline SHALL be: 0 to 12 s the camera climbs 140 m straight up over the player (camera override hook in `src/game/camera.ts`); 12 to 25 s the field of view widens from the play view to 175 degrees; 25 to 48 s a full-screen corridor of refracted light (the `collapse` step of the post stack, after `grade` and before `vignette`, TSL only); throughout, a radial channel split growing from 0.002 to 0.45 screen units, the sodium burn, polygonal bleed and prismatic streak grades, and exposure rising to 12 from 36 s. At 48.000 s every pass SHALL end on one frame: the screen is black and a 1 px cyan hairline shrinks to a 1 x 1 dot by 48.5 s and vanishes at 48.6 s; then 11 seconds of black; then the flow goes to `title`, which SHALL show only the prompt `[START NEW TAKE]` (no logo, no settings, no continue). Choosing it SHALL wipe the save and the story and start a new run. With reduced motion the sequence SHALL be a plain 3 s fade to black with no camera, lens or colour effects, then the same black hold and title. While the sequence runs the HUD SHALL show only a blinking `>`; during the black hold, nothing.

#### Scenario: Pullback: the camera climbs straight up over the player
- **WHEN** the timeline is read at 0 s and 12 s
- **THEN** the camera height rises monotonically by 140 m and ends less than 0.5 m off the vertical over the player

#### Scenario: FOV inversion: the angle widens from the play view to 175 degrees
- **WHEN** the timeline is read at 12, 18 and 24.99 s
- **THEN** the field of view starts at the play view, grows, and ends above 170 and at most 175 degrees

#### Scenario: Corridor and grading: split grows 0.002 to 0.45, exposure climbs to white-out
- **WHEN** the timeline is read from 0 to 48 s
- **THEN** the split grows monotonically from 0.002 to 0.45, the corridor is full at 30 s, and exposure is 1 at 30 s and about 12 just before 48 s

#### Scenario: The snap: at 48 s every pass ends on one frame and a cyan line shrinks to a dot
- **WHEN** the timeline is read just before and at 48 s, then at 48.25, 48.55 and 48.6 s
- **THEN** at 48 s the screen is black with only a half-screen-wide line and audio is cut; the line shrinks, becomes a dot, then is gone

#### Scenario: Black hold: eleven seconds of black, then the title
- **WHEN** the timeline is read from 48.6 s to 59.6 s
- **THEN** it is black with no HUD, and at 59.6 s it is done

#### Scenario: Reduced motion: a shortened plain fade
- **WHEN** the timeline is read with reduced motion
- **THEN** there is no camera pose and no collapse step, the fade is 0.5 at 1.5 s and 1 at 3 s, and the whole sequence is shorter

#### Scenario: The clock is stepped time
- **WHEN** one timeline advances 600 times by 1/60 s and another seeks to 10 s
- **THEN** both are at 10 s with the same camera, and neither runs past the end

#### Scenario: Eight quiet seconds in the hangar run the Collapse to the black hold and the empty title
- **WHEN** the low-tier hangar page steps to the trigger, then to 30, 52 and 60 seconds of the sequence
- **THEN** the HUD shows only the `>` cursor, the sequence passes the corridor within budget, the black hold hides every HUD part, and at the end the flow is `title` with one button `[START NEW TAKE]` and the normal title hidden

### Requirement: Collapse audio
Through the audio engine (`collapse(state)` on `AudioEngine`), driven each frame by the timeline: a low-pass on the whole world SHALL sweep from 20 kHz down to 28 Hz by 40 s while a trembling 28 Hz rumble rises; a clean sine SHALL sweep from 180 Hz at 12 s to 14,200 Hz at 48 s; on the cut every channel SHALL be hard-muted on that frame with no tail. No music. With reduced motion the world SHALL fade over 3 s without sweeps.

#### Scenario: Low-pass sweeps down to a 28 Hz rumble and the sine sweeps 180 Hz to 14,200 Hz
- **WHEN** the audio targets are read at rest, at 0, 12, 45 and 47.99 s
- **THEN** the low-pass is open at rest and at 0 s, 28 Hz at 45 s with the rumble audible, and the sine is 180 Hz at 12 s and above 14,000 Hz just before 48 s

#### Scenario: The cut hard-mutes every channel
- **WHEN** the audio targets are read with the cut set
- **THEN** the cut gain, the world, the rumble and the sine are all 0

#### Scenario: Reduced motion fades the world without sweeps
- **WHEN** the audio targets are read at 1.5 s with reduced motion
- **THEN** rumble and sine are silent and the world is at half level
