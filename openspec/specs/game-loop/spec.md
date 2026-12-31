# game-loop Specification

## Purpose

The fixed simulation step, the order of work in it and how the picture follows.

## Requirements

### Requirement: Fixed step with an accumulator
The game loop SHALL advance the simulation only in fixed steps of 1/60 s. Frame time SHALL be added to an accumulator, clamped to 0.1 s per frame, and one `step()` SHALL run for every whole 1/60 s in the accumulator, at most 3 per rendered frame. The remainder SHALL be kept for the next frame, except that more than 3 steps' worth left over SHALL be dropped.

#### Scenario: Sixty hertz display runs one step per frame
- **WHEN** ten frames of 1/60 s each are fed to the loop
- **THEN** the simulation tick rose by 10 plus or minus 1 and the render alpha of the last frame is between 0 and 1

#### Scenario: Short frames run no step
- **WHEN** a frame of 0.008 s is fed to an empty accumulator
- **THEN** no step runs and the render alpha is about 0.48

#### Scenario: Long frames are clamped
- **WHEN** a frame of 0.5 s is fed to the loop
- **THEN** at most 3 steps run and time beyond 3 steps' worth is dropped, not queued

#### Scenario: Frame is clamped before use
- **WHEN** a frame of 0.5 s is fed to an empty accumulator
- **THEN** only 0.1 s is added

#### Scenario: Remainder carries over
- **WHEN** a frame of 0.040 s is fed to an empty accumulator and then a frame of 0.012 s
- **THEN** the first frame runs 2 steps with remainder 0.0067 s and the second frame runs 1 step

#### Scenario: Frame delta never reaches the simulation
- **WHEN** the same action list is run with frame times of 1/30 s and with frame times of 1/144 s until tick 600
- **THEN** both simulation summaries are equal

#### Reference: Fixed step with an accumulator

Reference values:

| Frame time (s) | Steps run | Remainder after the frame (s) | Render alpha |
|---|---|---|---|
| 0.008 | 0 | 0.008 | 0.48 |
| 0.0167 (60 Hz display) | 1 | about 0 | about 0 |
| 0.0333 (30 Hz display) | 2 | about 0 | about 0 |
| 0.040 | 2 | 0.0067 | 0.40 |
| 0.0069 (144 Hz display), three frames in a row | 0, 0, 1 | 0.0040 after the third frame | 0.24 |
| 0.5 (tab was hidden, clamped to 0.1) | at most 3 | anything above 3 steps' worth is dropped | between 0 and 1 |

### Requirement: Order of work inside one step
Every `step()` SHALL run its systems in this order: clear events, advance the tick, copy current transforms to previous transforms, consume commands, refresh derived stats when dirty, decoys, Foundry hazards, player, skills, relics, nav flow field, people of the outposts, enemies, projectiles, delayed hits, enemy ailments, explosions, floor hazards, corpses, pickups, and then the closing systems of *Order of the closing systems*.

#### Scenario: Events are cleared first
- **WHEN** two steps run in a row and the first emitted a swing event
- **THEN** the second step's event list does not contain that swing event

#### Scenario: Tick advances exactly once per step
- **WHEN** `step(120)` is called from tick 0
- **THEN** the tick is 120 and previous transforms equal current transforms of entities that did not move in the last step

#### Scenario: Commands before player
- **WHEN** an equip command for a rifle and an attack action arrive in the same step
- **THEN** the attack that starts uses the rifle's timings (windup 12 steps with the Scoped Rifle's attack speed of minus 35 percent)

#### Scenario: Dodge beats a same-step strike
- **WHEN** the dodge action is pressed in the step in which an enemy strike would land on the player
- **THEN** the player takes no damage and iframes are 12 at the end of the step

#### Reference: Order of work inside one step

The order matters for these rules:

| Rule | Why the order gives it |
|---|---|
| A dodge started this step protects against a strike that lands this step | the player system runs before the enemy system, so iframes are already set |
| A kill this step already shows in the Compliance meter this step | enemy and projectile systems call the kill hook before rating timers run |
| A drop spawned this step cannot be picked up this step | pickups run after kills but a drop needs 20 steps of age |
| A command that changes equipment takes effect in this step's player system | commands run first and mark stats dirty, then stats refresh before the player system |
| The exit opens in the step the last guard dies | the kill hook opens the exit; interact runs after combat, so a held interact input at the exit can use it in the same step |

### Requirement: Order of the closing systems
After pickups, every `step()` SHALL run the remaining systems in this order: survival passives, stims, player ailments, rating timers, nearest station, Sector progress, interact, proving bay, chassis trial, prologue, bounties, Sector I record.

#### Scenario: Kill shows in the same step
- **WHEN** a swing kills a Proxy Frame in step N
- **THEN** the event list of step N holds a death event and a compliance event and the run's kill counter is already one higher

#### Scenario: A trial sees the whole step
- **WHEN** the hero hits the target in the step in which a chassis trial waits for that hit
- **THEN** the trial counts it in the same step

### Requirement: Systems rest while the finale holds the enemies
While the finale holds the enemies, the systems from enemies to enemy ailments SHALL rest.

#### Scenario: The finale holds the enemies
- **WHEN** a step runs while the finale holds the enemies
- **THEN** the systems from enemies to enemy ailments rest

### Requirement: Render sync and interpolation
Rendering SHALL read the simulation after the steps of a frame and interpolate transforms between the previous and current position with alpha equal to the accumulator divided by 1/60 s. The frame order SHALL be: input to actions, accumulate and step, render sync (ECS to objects, animation, particles, camera), render, copy HUD values into the HUD store.

#### Scenario: Interpolated position
- **WHEN** a body moved from x 10.0 to x 10.1 in the last step and alpha is 0.5
- **THEN** the drawn x is 10.05

#### Scenario: Teleport does not smear
- **WHEN** a level change sets previous position equal to current position
- **THEN** the drawn position equals the start point at every alpha

#### Scenario: Rendering does not write
- **WHEN** a frame is rendered without any step
- **THEN** the simulation part of the snapshot is unchanged

#### Scenario: HUD gets copies
- **WHEN** the HUD store is written after a frame
- **THEN** it holds plain values (numbers, arrays of plain objects) and no entity handles

#### Reference: Render sync and interpolation

```mermaid
sequenceDiagram
  participant D as Devices
  participant I as Input map
  participant L as Loop
  participant S as step()
  participant V as View sync
  participant R as Renderer
  participant H as HUD store
  D->>I: keys, pointer, wheel
  I->>L: Actions for this frame
  L->>S: 0..3 steps of 1/60 s
  S-->>L: events
  L->>V: positions, alpha, events
  V->>R: scene ready
  R-->>L: frame drawn
  L->>H: hp, meters, prompts
```

### Requirement: Pause and screen flow
The app flow SHALL be a state machine with the states title, playing, paused and dead. The loop SHALL call `step()` only in the state playing (a dead flow additionally runs one step to process a queued respawn). Audio SHALL pause with the game.

#### Scenario: Pause stops the simulation
- **WHEN** the flow is paused for 600 frames
- **THEN** the simulation tick does not change and no enemy moves

#### Scenario: Resume continues exactly
- **WHEN** the game is paused at tick 300 and resumed
- **THEN** the next step makes the tick 301 and the accumulator holds less than one step, so no burst of catch-up steps runs

#### Scenario: Death changes the screen
- **WHEN** the player's health reaches zero
- **THEN** the simulation flow is dead, the screen flow becomes dead and only a respawn command is processed

#### Scenario: Escape in a station panel closes the panel first
- **WHEN** a station panel is open and Escape is pressed
- **THEN** the panel closes and the flow stays playing

#### Scenario: Audio follows the flow
- **WHEN** the page becomes hidden
- **THEN** the game pauses, ambience and effect output are suspended and resume when the page is visible again (the pause menu itself keeps its sounds, see `audio-ambience`)

#### Reference: Pause and screen flow

| From | Event | To |
|---|---|---|
| title | START | playing |
| playing | PAUSE | paused |
| playing | DIED | dead |
| playing | TITLE | title |
| paused | RESUME | playing |
| paused | TITLE | title |
| paused | DIED | dead |
| dead | RESPAWN | playing |
| dead | TITLE | title |

```mermaid
stateDiagram-v2
  [*] --> title
  title --> playing: START
  playing --> paused: PAUSE (Esc)
  paused --> playing: RESUME
  playing --> dead: DIED
  paused --> dead: DIED
  dead --> playing: RESPAWN
  playing --> title: TITLE
  paused --> title: TITLE
  dead --> title: TITLE
```

### Requirement: Hit-stop is presentation only
Hit-stop SHALL be a short pause of the game layer's step calls after a heavy hit, never a change inside `step()`: while it lasts no frame time is added to the accumulator. It SHALL NOT change the result of any action list: the same seed and actions SHALL give equal summaries with and without hit-stop. Its durations SHALL live in one tuning table (`FEEDBACK` in `src/game/contracts/feedback.ts`) and SHALL be off when reduced motion is on.

#### Scenario: Hit-stop leaves results equal
- **WHEN** the same seed and action list run once with hit-stop enabled and once with it disabled
- **THEN** the summaries at tick 900 are equal

#### Scenario: Hit-stop delays steps, not time inside a step
- **WHEN** hit-stop freezes the loop for some frames
- **THEN** the tick does not advance during those frames and no step runs with a longer duration

#### Scenario: Soup is not stopped by trash hits
- **WHEN** ten Proxy Frames are hit without dying or crit within 60 steps
- **THEN** no hit-stop is requested

#### Scenario: Player hit stops briefly
- **WHEN** an enemy hit lands on the player and reduced motion is off
- **THEN** the loop adds no frame time for the next two 60 Hz frame intervals

#### Scenario: Reduced motion <!-- scenario-id: game-loop-hit-stop-is-presentation-only-reduced-motion -->
- **WHEN** reduced motion is on and the player is hit
- **THEN** no hit-stop is requested

#### Scenario: Test mode has no hit-stop
- **WHEN** the game runs with `?test=1`
- **THEN** `step(n)` always advances exactly n steps

#### Reference: Hit-stop is presentation only

| Event | Hold in 60 Hz steps |
|---|---|
| Player damage, critical hit, elite hit or static detonation | 2 |
| Explosion or elite death | 3 |
| Understudy death or player death | 4 |
| Ordinary noncritical hit or kill, step, swing, shot, drop or pickup | 0 |

When several triggers fire in one frame the longest wins. For six steps after release, requests of two steps or less are ignored. Reduced motion and test mode suppress all holds.

### Requirement: Level change inside a step
A travel, exit or respawn command SHALL build the next level inside the step that processes it. The `level` event SHALL be the first event of that step's list. Everything except the player and the world traits SHALL be removed, paint SHALL be cleared, and enemies and breakable props SHALL be spawned.

#### Scenario: Level event first
- **WHEN** a travel command to the tenement is processed at the gate
- **THEN** the first event of the step is `level` with scene tenement and depth 0

#### Scenario: Paint is cleared
- **WHEN** a sector with 200 painted cells is left through its exit
- **THEN** the next level's paint grid has no set cell

#### Scenario: Everything but the player is replaced
- **WHEN** a level change happens with 12 drops, 3 corpses and 2 projectiles on the floor
- **THEN** none of them exists in the next level

#### Scenario: Hub arrival heals
- **WHEN** the player arrives in the hub with 31 of 100 health, 0 energy and a recharging stim
- **THEN** health is full, the injector keeps recharging and the vendors are restocked

#### Scenario: Seed of a level
- **WHEN** the tenement is entered with master seed 7 and 0 sectors cleared
- **THEN** the level seed is derived from the string `tenement:0:0` and the master seed, so entering again in the same state builds an equal level

#### Reference: Level change inside a step

Reset list when a level is entered:

| Item | After the change |
|---|---|
| Enemies, corpses, drops, projectiles, decoys | removed |
| Pending delayed hits and explosions | cleared |
| Paint grid | new, all zero, w by h cells |
| Player position | level start point, previous position equal |
| Player velocity, iframes, still counter, attack | zero |
| Player health | kept in sectors; full on hub arrival |
| Player energy | kept (a respawn also refills it) |
| Compliance, Friction, kills, inventory | kept |
| Exit | open at once only when the level has no guard enemies |
| Enemy spawn state | asleep, scattered facing from the spawn RNG |

### Requirement: Deterministic time in test mode
With `?test=1` the loop SHALL ignore wall-clock time. Only the hooks SHALL advance the simulation: `step(n)` runs n steps synchronously and `frame()` runs one step and renders on the next animation frame. A snapshot SHALL hold no timings.

#### Scenario: Step is exact
- **WHEN** `step(120)` is called
- **THEN** the snapshot's tick rose by 120

#### Scenario: Frame is one step
- **WHEN** `await frame()` is called
- **THEN** the tick rose by 1 and exactly one render happened

#### Scenario: Idle test page does not run
- **WHEN** a test page waits two seconds without hook calls
- **THEN** the tick has not changed

#### Scenario: Snapshot has no clock
- **WHEN** two fresh pages run the same steps and take a snapshot
- **THEN** the snapshots are equal

### Requirement: Command queue
Commands SHALL be consumed in arrival order inside the step, each against the state left by the previous one. While the flow is dead only `respawn` SHALL be processed. A command that needs a station SHALL be refused when the player is not within station range at that moment.

#### Scenario: Order is kept
- **WHEN** a sell command and a buy command for the same index arrive in one step
- **THEN** the sell runs first and the buy sees the Scrip it gave

#### Scenario: Dead flow ignores commands
- **WHEN** a buy command arrives while the flow is dead
- **THEN** nothing changes and no vendor event is emitted

#### Scenario: Out of range is refused
- **WHEN** a scrap command arrives with the player 4.0 m from the Calibration Bench
- **THEN** the Calibration Bench's station range is 3.5 m, so a vendor event with action denied is emitted and the item is kept

#### Scenario: Queue is emptied
- **WHEN** a step consumed three commands
- **THEN** the action's command list is empty afterwards
