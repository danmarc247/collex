# hit-feedback Specification

## Purpose

TBD - created by archiving change hit-feedback-table. Update Purpose after archive.

## Requirements

### Requirement: One table for event feedback
The game SHALL take hit-stop, camera shake, screen flash and colour pulse for every simulation event from one table in `src/game/feedback.ts`, and `game.ts` SHALL hold no feedback number of its own. Hit-stop SHALL be stored in simulation steps (1 step = 1/60 s).

#### Scenario: Every row is reached
- **WHEN** `feedbackFor` is called with each of these events in turn: a hit on trash, a crit hit, a killing hit on trash, a hit on the player, the death of an elite, the death of `understudy`, an explosion, a static detonation, a player death, a dodge, a shot, a prop break, an exit opening
- **THEN** each returns the values of its own row and none returns zeros on all channels except the hit on trash (shake 0.08 only)

#### Scenario: Loop holds no number
- **WHEN** the source of `src/game/game.ts` is searched for `GAME.hitStop`, `GAME.shake` and a literal passed to `rig.addShake`
- **THEN** there is no match

#### Scenario: Boss death now has an effect
- **WHEN** a death event of kind `understudy` reaches the loop
- **THEN** the hit-stop is 4 steps, the shake impulse is 0.85 and the white flash request is 0.3 and displayed opacity is capped at 0.25

### Requirement: Rows of the table
The table SHALL hold the rows below. The owner approved these values on 2026-12-22. Flash values are requests before the 0.25 screen limit.

#### Scenario: Crit on a trash enemy
- **WHEN** one hit event with crit true and killed false on a non-elite arrives
- **THEN** the result is hit-stop 2, shake 0.22, no flash, pulse 0.35

#### Scenario: Killing a trash enemy counts once
- **WHEN** a hit event with killed true and a death event with elite false arrive in the same frame
- **THEN** the shake is 0.16 (one row), not 0.16 plus a second death shake

#### Scenario: Unknown events
- **WHEN** an event of type `step`, `splat` or `bark` arrives
- **THEN** it contributes nothing

#### Reference: Rows of the table

| Row | Event | Hit-stop (steps) | Shake | Flash | Pulse |
|---|---|---|---|---|---|
| hitTrash | hit on a non-elite enemy | 0 | 0.08 | none | 0 |
| hitHeavy | crit hit, or hit on an elite | 2 | 0.22 | none | 0.35 |
| killTrash | killing hit on a non-elite | 0 | 0.16 | none | 0 |
| hurt | hit on the player | 2 | 0.35 | crimson `0xd1123f` 0.25 | 0.6 |
| eliteDeath | death with elite true | 3 | 0.5 | white 0.12 | 0 |
| bossDeath | death of kind `understudy` | 4 | 0.85 | white 0.3 | 0 |
| explosion | explosion | 3 | 0.6 | amber `0xffb347` 0.22 | 0 |
| static | static detonation | 2 | 0.4 | blue `0x3d8bff` 0.18 | 0 |
| playerDeath | player death | 4 | 0.9 | crimson 0.5 | 0 |
| dodge | dodge | 0 | 0.04 | none | 0 |
| shot | player shot | 0 | 0.1 | none | 0 |
| propBreak | prop break | 0 | 0.12 | none | 0 |
| exitOpen | exit opens | 0 | 0.2 | cyan `0x18e0d0` 0.12 | 0 |

### Requirement: Combine inside one frame by maximum
Rows of events that arrive in the same rendered frame SHALL combine channel by channel by maximum, not by sum. The flash colour SHALL be the colour of the row with the largest flash amount. The combined hit-stop SHALL be clamped to 4 steps and the combined shake to 1.

#### Scenario: Barrel next to a hurt
- **WHEN** an explosion (stop 3, shake 0.6, amber 0.22) and a hurt (stop 2, shake 0.35, crimson 0.25) arrive in one frame
- **THEN** hit-stop is 3, shake is 0.6, flash is 0.25 and its colour is crimson

#### Scenario: Clamp
- **WHEN** a player death (stop 4) and a boss death (stop 4) arrive together
- **THEN** hit-stop is 4, not 8, and shake is 0.9

### Requirement: Stacking across frames
The shake impulse of a frame SHALL be added to the camera's current shake and the sum SHALL be capped at 1. A new hit-stop request SHALL replace the remaining hit-stop only when it is longer; requests SHALL never add up.

#### Scenario: Shake builds up
- **WHEN** the camera shake is 0.4 and a frame brings an impulse of 0.35
- **THEN** the shake becomes 0.75; a second impulse of 0.35 in the next frame makes it 1

#### Scenario: Longer hit-stop wins
- **WHEN** 1 step of hit-stop remains and a request for 3 steps arrives
- **THEN** 3 steps remain; a later request for 2 steps while 3 remain changes nothing

### Requirement: Hit-stop freezes real time, not the simulation
A hit-stop of N steps SHALL stop the real-time accumulator for N/60 s of rendered time, so that no simulation step runs in that time; it SHALL never skip or shorten a step. The loop SHALL ignore hit-stop in test mode (`?test=1`), where wall-clock time is ignored.

#### Scenario: Two steps
- **WHEN** a hurt row (2 steps) is applied at the start of a frame and the next frames last 16.7 ms each
- **THEN** no simulation step runs for the next 2 frames, and the third frame runs steps again

#### Scenario: Test mode
- **WHEN** the page runs with `?test=1` and `step(30)` is called after a boss death
- **THEN** 30 steps run and `snapshot()` is the same as in a run without the death event's feedback

### Requirement: Refractory time after hit-stop
After a hit-stop ends, any request of 2 steps or less SHALL be ignored for 6 steps (100 ms); requests of 3 or 4 steps SHALL always apply. Shake and flash SHALL NOT be affected.

#### Scenario: Mob of runners
- **WHEN** hurt rows (2 steps) arrive at steps 0, 3, 6 and 9 of a run
- **THEN** the hits at steps 0 and 9 trigger freezes and the hits at steps 3 and 6 fall inside the refractory period

#### Scenario: Boss inside the window
- **WHEN** a boss death (4 steps) arrives 2 steps after a hurt freeze ended
- **THEN** it applies

### Requirement: Reduced motion
With reduced motion on, the feedback SHALL return shake 0 and hit-stop 0, SHALL cap the flash amount at 0.15, and SHALL keep the pulse. In test mode the feedback SHALL behave as reduced motion.

#### Scenario: Boss death, reduced motion
- **WHEN** a boss death arrives with reduced motion on
- **THEN** shake is 0, hit-stop is 0, flash is white 0.15

#### Scenario: Hurt, reduced motion
- **WHEN** the player is hit with reduced motion on
- **THEN** flash is crimson 0.15 and pulse is 0.6

### Requirement: Settings scale
The saved settings SHALL hold `shakeScale` and `flashScale`, each 0 to 1 with default 1. Shake SHALL be multiplied by `shakeScale` and flash by `flashScale` after the table is read and before the clamps; hit-stop SHALL NOT be scaled. Values outside 0 to 1 SHALL be clamped on load.

#### Scenario: Half shake
- **WHEN** `shakeScale` is 0.5 and an explosion arrives
- **THEN** the shake impulse is 0.3

#### Scenario: Flash off
- **WHEN** `flashScale` is 0 and the player is hit
- **THEN** the flash amount is 0 and the pulse is still 0.6

#### Scenario: Bad saved value
- **WHEN** a save holds `shakeScale` 3
- **THEN** it loads as 1

### Requirement: Elite lookup
The loop SHALL pass an `isElite(entity)` function from the world to `feedbackFor`, so that a hit on an elite uses the hitHeavy row.

#### Scenario: Elite hit
- **WHEN** a non-crit hit lands on an elite enemy
- **THEN** the row is hitHeavy (stop 2, shake 0.22)
