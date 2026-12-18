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

### Requirement: The Interlocutor and the staged hangar
On entering the hangar a non-hostile figure, the Interlocutor, SHALL sit on the chair: a sim entity with Position and Facing (trait `Interlocutor`, not an `Enemy`, so nothing attacks, wakes, targets or counts him) that turns lazily on the pedestal. Before the cue he SHALL speak the lines of `INTERLOCUTOR.lines` (`src/sim/tuning.ts`, dry corporate voice) as `bark` events at fixed steps. Slain actors in the hangar SHALL lie flat and stay: the corpse data carries a boolean `flat` (set only in the hangar), and a flat corpse never dissolves into foam. From `STAGE.easeSteps` quiet steps the actors SHALL stop starting attacks and lower a raised prop, and from `STAGE.holdSteps` they SHALL wait (the Interlocutor adds one line), so that standing still is survivable. Actors that woke early because the player walked up to them SHALL wait for the cue.

#### Scenario: The Interlocutor sits on the chair, cannot be attacked and speaks before the cue
- **WHEN** a hangar simulation runs to the cue
- **THEN** one `Interlocutor` entity sits on the chair cell and is not an enemy (there are still twelve), his lines are barked at their steps before tick 90, and `Roll the tape!` follows at tick 90

#### Scenario: The Interlocutor is gone outside the hangar
- **WHEN** a hub simulation runs 120 steps
- **THEN** there is no `Interlocutor` entity

#### Scenario: Slain actors in the hangar lie flat and stay, with no foam
- **WHEN** an actor is slain in the hangar and the simulation runs past the corpse timer
- **THEN** its corpse has `flat` true, still exists and no `foam` event was emitted

#### Scenario: Slain enemies outside the hangar are not flat and still dissolve
- **WHEN** an enemy is slain in another scene
- **THEN** its corpse has `flat` false and dissolves into foam after the timer

#### Scenario: Standing still among the actors is survivable: they lower their weapons and stop attacking
- **WHEN** the player stands still two metres from the chair through the cue, the hold and the whole quiet window
- **THEN** after the hold every actor is idle, the player keeps over 60 percent of their integrity, loses no more, and the `collapse` fires once

#### Scenario: The ease: from the ease step on no new attack starts and wind-ups are cancelled
- **WHEN** the player stays quiet from the cue
- **THEN** from `STAGE.easeSteps` on no actor is in the wind-up state

#### Scenario: The hold: the Interlocutor adds a line when the actors lower their props, and an attack lifts it
- **WHEN** the quiet count reaches `STAGE.holdSteps`
- **THEN** the Interlocutor barks `INTERLOCUTOR.hold` on that step

#### Scenario: Actors that woke early wait for the cue
- **WHEN** the player walks up to the actors before tick 90 without attacking
- **THEN** every actor is idle until the cue

### Requirement: Paint lifts off the floor and the corridor is rich
At the start of the Collapse the floor paint SHALL lift off: the timeline exposes `lift` (0 to 1 from 0.4 to 11 s, then 1) and `motes` (a field of coloured motes the paint leaves rising, in with the lift, thinning out between 16 and 30 s), both 0 with reduced motion and after the snap. The lift SHALL be applied where the floor reads the paint layer (`PaintLayer.sample`, patchy, TSL) and the motes in the `collapse` post step, with no extra draw call. The corridor of light (25 to 48 s) SHALL be refracted glass walls with dispersed colour channels, panels and ribs tinted from the palette (ultraviolet, cyan, gold, crimson, magenta), light streaks racing down radial lanes, scan lines and a depth fade into an ultraviolet haze. All TSL; it SHALL work with `?forceWebGL=1` within the low budget.

#### Scenario: The paint lifts off the floor from the start and the floor stays bare, with a field of motes
- **WHEN** the timeline is read from 0 to 48 s
- **THEN** `lift` grows monotonically from 0 to 1 by 11 s and stays 1, and `motes` rise from 0, reach 1 and are 0 again from 30 s

#### Scenario: Reduced motion and the snap lift nothing
- **WHEN** the timeline is read with reduced motion, and just after the snap
- **THEN** `lift` and `motes` are 0

#### Scenario: Lifting paint and the corridor stay within the low budget
- **WHEN** the low-tier hangar page is at 8 s and at 30 s of the sequence
- **THEN** each frame stays within 150 draw calls and 200,000 triangles (the end-to-end run in `tests/e2e/finale.spec.ts`; the step compiles on the fallback in `tests/browser/renderer.browser.test.ts`)

### Requirement: Chorus of telemetry
Layer 2 of the Collapse audio SHALL be overlapping, pitch-shifted replays of the engine's own combat and vendor sounds (entries of the one-shot table in `sounds.ts`, rendered on demand, no files), panned erratically, from 12 s: 1.5 replays per second thickening exponentially to 52 per second and a rising level by 40 s, a metallic roar that holds until the cut, on which every replay in flight is stopped on that frame. It SHALL go around the low-pass, be silent with reduced motion and contain no music.

#### Scenario: The chorus builds to a roar between 12 and 40 seconds
- **WHEN** the chorus targets are read before 12 s, then each second to 40 s and at 47.99 s
- **THEN** rate, level and pitch spread are 0 or at their floor before 12 s, grow strictly to 40 s and then hold

#### Scenario: The cut and reduced motion silence the chorus
- **WHEN** the chorus targets are read with the cut, with reduced motion and at rest
- **THEN** rate and level are 0

#### Scenario: The chorus replays only sounds that exist in the engine table, combat and vendor kinds
- **WHEN** the chorus sound list is read
- **THEN** every name is in the sound table, with vendor and combat kinds among them
