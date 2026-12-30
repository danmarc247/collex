# hero-locomotion Specification

## Purpose

How K-04 moves: starting, stopping, sliding along walls, dodging, clicking to walk, and the signs that go with it.

## Requirements

### Requirement: Crisp Acceleration, Deceleration, and Micro-Turn Ramps
The simulation SHALL drive player ground velocity with an asymmetric acceleration curve reaching >= 55% top speed on step 1 and full speed within 3 steps, rapid zero-overshoot braking (snapping to 0 below 0.05 m/s on dry ground), direction-preserving micro-turns (< 90 deg), and sharp pivot braking on reversals (> 90 deg).

#### Scenario: Snappy acceleration start and crisp dry-floor stop
- **GIVEN** a deterministic simulation at seed `7` with Unit K-04 at rest on `Surface.CONCRETE`
- **WHEN** `moveX = 1` is held for `3` steps and then cleared (`moveX = 0`) for `3` steps
- **THEN** speed reaches `>= 55%` of top speed after step `1` and `100%` within `3` steps
- **AND** after `3` idle steps on dry concrete, `Velocity` snaps cleanly to `{ x: 0, z: 0 }` with zero residual drift

#### Scenario: Micro-turn preserves speed while sharp reversal pivots cleanly
- **GIVEN** Unit K-04 is moving east at full speed
- **WHEN** movement intent rotates `30` degrees north-east for `2` steps versus reversing `180` degrees west
- **THEN** the `30`-degree micro-turn retains `>= 90%` of top speed
- **AND** the `180`-degree reversal brakes and re-accelerates west faster than a naive linear clamp

### Requirement: Sliding along walls and past corners
When player movement meets a blocked hex cell or solid prop, `moveCircle` SHALL push K-04 out of it against the exact hexagon, so that the motion along the wall remains and K-04 never snags or stalls when brushing a corner.

#### Scenario: Diagonal wall contact preserves tangential glide speed
- **GIVEN** Unit K-04 approaches a straight row of blocked hex walls at a `30`-degree grazing angle
- **WHEN** `step()` advances for `30` steps with constant diagonal input
- **THEN** K-04 advances steadily along the wall tangent each step without entering blocked cells or zeroing tangential velocity

#### Scenario: Brushing a hex wall corner glides smoothly past without snagging
- **GIVEN** Unit K-04 moves parallel to a corridor wall and clips the vertex of a protruding wall hex by `<= 0.25` m
- **WHEN** `step()` advances for `20` steps
- **THEN** K-04 moves forward on every step, passes the vertex into the open corridor and never overlaps the wall

### Requirement: Input-Buffered Dodge-Roll, Cancel Windows, and Cooldown
The simulation SHALL buffer `dodge` inputs for `DODGE_BUFFER_STEPS` (`8` steps) and trigger immediately upon entering attack recovery (`windup + active`) or when `dodgeCooldown` hits `0` with `energy >= DODGE.cost`, granting `DODGE.iframes` steps. The HUD store SHALL carry the remaining cooldown as `dodgeCooldownPct`.

#### Scenario: Buffered dodge during attack active frames cancels immediately into recovery
- **GIVEN** Unit K-04 is mid-swing in attack `windup`/`active` with full energy and `0` dodge cooldown
- **WHEN** `dodge: true` is sent `3` steps before attack recovery opens, followed by `step()` through recovery entry
- **THEN** the buffered dodge executes on the exact first step of attack recovery (`Player.state === 'dodge'`)
- **AND** `sim.events` emits `dodge` on that cancel step

#### Scenario: Dodge applies energy cost, i-frames, cooldown, and HUD readiness state
- **GIVEN** Unit K-04 has full energy (`100`) and `0` dodge cooldown
- **WHEN** a dodge executes and HUD state syncs
- **THEN** `energy` drops by `DODGE.cost`, `iframes` starts at `DODGE.iframes`, and `dodgeCooldown > 0`
- **AND** the HUD store reports `dodgeCooldownPct > 0` until cooldown reaches `0`

#### Scenario: Dodge button shows the remaining cooldown
- **WHEN** half of the dodge cooldown is left
- **THEN** the sweep of the skill buttons covers half of the dodge button, the button is dimmed and shows its cooling icon, and all three signs end with the cooldown

### Requirement: Directional input and smooth ground clicks
Holding the left mouse button SHALL update the ground target continuously. Browser and headless simulation SHALL use the same deterministic hex field to skip intermediate centres when the player has clearance. Directional input SHALL cancel the target on the same step. Orders without the smoothing flag SHALL retain their original route for replay compatibility.

#### Scenario: Click-to-move string-pulls smoothly around wall corners
- **GIVEN** a `moveTo` target placed around an L-shaped wall corner with no direct line of sight
- **WHEN** `step()` advances for `60` steps with `moveTo` active
- **THEN** K-04 navigates around the wall corner along smoothed segments without zig-zagging through every hex centre or stalling against the wall

#### Scenario: Directional WASD input cancels active click-to-move on the same step
- **GIVEN** an active `moveTo` path is steering Unit K-04 east
- **WHEN** a single step receives `moveX = -1` (or non-zero WASD/left-stick input)
- **THEN** `actions.moveTo` and any cached waypoints are cleared on that same step and K-04 accelerates west immediately

### Requirement: Paint traction and step sounds
Movement SHALL depend on paint only: `Paint.CYAN` grants `1.25x` speed and `1.2x` acceleration, `Paint.OCHRE` lowers speed and acceleration. Every unpainted floor, wet asphalt included, SHALL start and stop the player as dry concrete does. `step` events SHALL alternate between the left and the right foot (`foot: 'l' | 'r'`), and the left step SHALL always sound a little lower than the right one.

#### Scenario: Wet asphalt does not slide
- **WHEN** the player runs at top speed on `Surface.ASPHALT` and on `Surface.CONCRETE` and releases the keys
- **THEN** the speed is the same after each step and 0 after 2 steps

#### Scenario: Cyan paint boosts speed and footfall events alternate stride phases cleanly
- **GIVEN** Unit K-04 runs across `Paint.CYAN` tiles for `40` steps
- **WHEN** `sim.events` are collected across the run
- **THEN** top ground speed equals `1.25x` base speed
- **AND** emitted `step` events carry `wet: true` and alternate `foot` strictly between `'l'` and `'r'`

#### Scenario: Left and right steps sound different
- **WHEN** eight steps in a row are heard on one floor
- **THEN** every left step plays more slowly, and so lower, than every right step, whatever the random share of the sound

### Requirement: TSL Afterimage Ghost Trail
During `Player.state === 'dodge'`, the actors view SHALL spawn pose-frozen `Afterimages` clones when the roll passes steps `1`, `4`, `7` and `10` (`stateSteps`), also when the frame rate skips the exact step, on `mid`, `high`, and `ultra` tiers using a `three/tsl` Fresnel `MeshBasicNodeMaterial` (`?forceWebGL=1` compatible), additive, cyan (`#18e0d0`) and gone after 0.22 s, and suppress ghosts on `low` and `minimal` tiers.

#### Scenario: Dodge spawns TSL afterimage ghosts on mid+ tiers and none on low tier
- **GIVEN** Chromium boots `/?test=1&seed=7&scene=tenement&forceWebGL=1` under `mid` (or `ultra`) versus `low` quality
- **WHEN** the player executes a `dodge` and advances `6` frames
- **THEN** `afterimages` count is `> 0` on `mid`+ with zero WebGL/shader errors
- **AND** `afterimages` count remains `0` on `low` tier

#### Scenario: Ghosts keep to the steps of the roll
- **WHEN** a dodge starts at any tick and every step is drawn
- **THEN** new ghosts appear at steps 1, 4, 7 and 10 of the roll
- **AND** a roll drawn only every second or third step still leaves four ghosts

### Requirement: Locomotion Animation Blending, Lean, and Foot Grounding
The hero actor view SHALL match walk/run/strafe clip playback rate to ground speed (`HERO_LOCO`), lean `rig.lean` towards the acceleration of the body: to the inner side of a turn, forward when starting and back when stopping, by at most 5 degrees, damped, upright at a steady speed and in a dodge (disabled under `reducedMotion`), blend stride reach to zero during stop-plant deceleration, and maintain `HeroSkeleton` 2-bone leg IK foot grounding (`lowestContact`) without mutating ECS state.

#### Scenario: Turning and accelerating apply damped rig lean without mutating ECS state
- **GIVEN** Unit K-04 runs and turns sharply in `ActorsView` with `reducedMotion: false`
- **WHEN** `ActorsView.update()` runs over `10` rendered frames
- **THEN** `rig.lean.rotation.z` and `rig.lean.rotation.x` respond to turn rate and acceleration and stay within 5 degrees, and are `0` when `reducedMotion: true`
- **AND** `snapshot().player` before and after rendering is deeply identical

#### Scenario: Foot IK grounding keeps planted sole at floor height across walk and stop-plant
- **GIVEN** Unit K-04 transitions from full run into a stop-plant idle pose
- **WHEN** `HeroSkeleton.update()` resolves leg IK and `lowestContact()` across `12` frames
- **THEN** the lowest foot sole remains grounded at floor height (`>= -0.02` m and `<= 0.05` m during stance/idle) without foot-sink or snap popping

### Requirement: Tangential wall velocity projection
When K-04 slides against a blocked hex cell or solid prop, `playerStep` SHALL project inward velocity onto the wall tangent via `projectTangentialSlide` so facing and acceleration stay aligned with the slide.

#### Scenario: Diagonal wall slide projects velocity and facing along the wall tangent
- **GIVEN** K-04 runs diagonally into a straight hex wall
- **WHEN** `step()` advances into wall contact
- **THEN** the inward normal component of `Velocity` is projected out onto the wall tangent and K-04 does not face straight into the wall while sliding

### Requirement: Depenetration recovery
If any body remains overlapping a blocked cell after collision passes, `resolve` SHALL recover it to the nearest clear walkable cell.

#### Scenario: Trapped entity recovers to the nearest walkable cell without getting stuck
- **GIVEN** a circle body starts overlapping blocked hex cells
- **WHEN** `resolve()` runs collision depenetration
- **THEN** the body is recovered to a walkable cell with zero solid overlap

### Requirement: Click-to-move against blocked goals
Click-to-move SHALL invalidate its cached flow field on `walkRevision` changes, respect `roomySteps` and `clearLane`, and stop cleanly instead of grinding against blocked goals.

#### Scenario: Click-to-move stops cleanly on blocked targets and routes around solid props
- **GIVEN** K-04 receives a click-to-move order targeting a wall, solid prop, or occluded point
- **WHEN** `step()` advances
- **THEN** K-04 routes using `roomySteps` and `clearLane` without grinding indefinitely against the obstacle

### Requirement: Wall-respecting combat
Melee swings, radial/cone/dash skills, echoes, and explosions SHALL require unobstructed wall `lineOfSight`.

#### Scenario: Melee swings and AoE skills do not hit targets through solid walls
- **GIVEN** an enemy stands on the opposite side of a solid hex wall within nominal swing or AoE range
- **WHEN** K-04 performs a melee attack or radial/cone/dash skill
- **THEN** the solid wall blocks the hit and the enemy takes no damage
