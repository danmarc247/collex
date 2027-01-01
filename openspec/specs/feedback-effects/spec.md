# feedback-effects Specification

## Purpose

Translate simulation events into hit-stop, camera shake, screen flash, colour pulse and motion of the hit figure. Damage numbers and event banners in the world are specified in `world-combat-text`, the flash limits in `photosensitive-safety`.

## Requirements

### Requirement: One table for event feedback
The game SHALL take hit-stop, camera shake, screen flash and colour pulse for every simulation event from one table (`src/game/contracts/feedback.ts`, read through `src/game/feedback.ts`), and `game.ts` SHALL hold no feedback number of its own. Hit-stop SHALL be stored in simulation steps (1 step = 1/60 s).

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
The table SHALL hold the rows below. The owner approved these values on 2026-12-22. Flash values are requests before the 0.25 screen limit of `photosensitive-safety`. An explosion that is contained SHALL request no flash.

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
| stim | stim used | 0 | 0 | green `0x22e89a` 0.2 | 0.35 |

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

### Requirement: Shake decay and size
The camera SHALL offset position and look-at by sin(61.3 t) and cos(47.9 t) times shake squared times 0.38 m, and SHALL reduce shake each frame by 8 x dt x shake plus 0.4 x dt; a named fixed camera and a camera snap SHALL reset shake to 0.

#### Scenario: Full shake
- **WHEN** shake is 1
- **THEN** the maximum offset is 0.38 m

#### Scenario: Fade out
- **WHEN** no new shake arrives
- **THEN** shake reaches 0 within about 0.4 s from 1

### Requirement: Flash and pulse on screen

Flash SHALL fade by 1.8 per second and pulse by 2.5 per second. The screen SHALL limit a flash to an opacity of 0.25 and space flash starts by at least 0.35 s. The colour shift SHALL include 0.25 times the friction share.

#### Scenario: Player hit

- **WHEN** the player is hit
- **THEN** the flash starts at 0.25 and fades to 0 in about 0.14 s

#### Scenario: Boss death

- **WHEN** the boss death row requests a flash of 0.3
- **THEN** the screen shows at most 0.25

### Requirement: Reduced motion

With reduced motion on, the feedback SHALL return shake 0 and hit-stop 0 and cap the flash at 0.15, and SHALL keep the pulse. While *Reduce flashing* is on (`photosensitive-safety`), flash and pulse SHALL not show. In test mode (`?test=1`) the motion helpers SHALL behave as reduced motion.

#### Scenario: Boss death, reduced motion

- **WHEN** a boss death arrives with reduced motion on and *Reduce flashing* off
- **THEN** shake is 0, hit-stop is 0 and the flash is white 0.15

#### Scenario: Hurt, reduced motion

- **WHEN** the player is hit with reduced motion on and *Reduce flashing* off
- **THEN** flash is crimson 0.15 and pulse is 0.6

#### Scenario: Reduce flashing on

- **WHEN** *Reduce flashing* is on and an explosion arrives
- **THEN** flash and pulse stay 0

#### Scenario: Test mode

- **WHEN** the page boots with `?test=1`
- **THEN** a hit squash is skipped and the enemy rests at its base scale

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

### Requirement: Every action answers on two channels

Every player attack, dodge, skill cast, stim and stagger SHALL answer on at least two channels (animation, sound, particles, camera or HUD) within 2 frames of the input or simulation event.

#### Scenario: Melee hit

- **WHEN** a melee swing connects with an enemy
- **THEN** the weapon sound and the impact particles start within 2 frames

#### Scenario: Dodge

- **WHEN** the player dodges out of a recovery
- **THEN** the dash animation and the dust particles start within 2 frames

### Requirement: Hit squash
A non-lethal hit on an enemy that has no reactions of its own SHALL squash and stretch its root scale (amplitude 0.11 over 150 ms, or 0.18 over 220 ms on a crit, ease outExpo). A minor enemy that reacts with its joints, or as a floating body, SHALL keep its size when hit. A killing hit SHALL NOT start a squash.

#### Scenario: Killing blow
- **WHEN** a hit has killed true
- **THEN** no squash starts and no flinch starts

#### Scenario: Normal hit
- **WHEN** a non-crit hit lands on a living enemy without reactions
- **THEN** x and z scale 1.11 times base and y 0.90 times base ease back over 150 ms

#### Scenario: A reacting enemy keeps its size
- **WHEN** a hit lands on a minor enemy that has reactions
- **THEN** its scale stays at its base and its joints take the blow

### Requirement: Other floating texts
A pickup SHALL spawn a cyan text (the item name, or "+amount kind") at the pickup point; a compliance or friction change of at least 1 in size SHALL spawn a signed text with its reason at the player (compliance amber, friction magenta, both 0.9 times size). The decayed interface SHALL prefix damage numbers with a delta sign.

#### Scenario: Compliance
- **WHEN** a compliance event with delta 4 and reason "kill" arrives
- **THEN** an amber text "+4 kill" appears at the player

#### Scenario: Small delta
- **WHEN** a friction event has delta 0.4
- **THEN** no text spawns

### Requirement: Hits stay visible on white floors
On a white floor, struck figures SHALL turn to dark ink, so that they stay darker than the floor. Elsewhere they SHALL light up in cold pale ash, light and dark parts swapped. The colour split of the picture after a hit SHALL be at most a quarter as strong on a white floor as on a dark one. With *Reduce flashing* on, a hit SHALL NOT change the colours of the hero on any floor; sound, damage number and health bar still show it.

#### Scenario: Struck on white
- **WHEN** the hero or an enemy is struck in White Void
- **THEN** the struck figure stays clearly darker than the floor and shows no warm colour

#### Scenario: Struck on dark
- **WHEN** the hero or an enemy is struck on a dark floor, also under an amber lamp
- **THEN** the struck figure lights up and its colour is cold

#### Scenario: Colour split on white
- **WHEN** the hero is struck in White Void
- **THEN** the colours of the picture split at most a quarter as far as on a dark floor

#### Scenario: Hero struck with reduced flashing
- **WHEN** *Reduce flashing* is on and the hero is struck, on a white or a dark floor
- **THEN** the hero does not light up or change colour

### Requirement: A hit shows cold and short
The change of colour of a struck figure SHALL fade within 0.12 seconds from its first picture on and SHALL keep shading and outline of the body. It SHALL NOT turn any figure beige, tan, pink or red.

#### Scenario: Never like skin
- **WHEN** a figure is struck, on any floor and under any lamp
- **THEN** its colour does not lean to the warm side
