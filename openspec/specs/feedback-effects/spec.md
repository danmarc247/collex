# feedback-effects Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Camera shake per event
The game loop SHALL add camera shake on these events, in units of the 0 to 1 shake value: player hit 0.28, enemy hit 0.08, enemy crit hit 0.18, explosion 0.45, any death 0.14; shake SHALL be capped at 1 in total.

#### Scenario: Crit on an enemy
- **WHEN** a hit event with crit true on an enemy arrives
- **THEN** shake rises by 0.18

#### Scenario: Stacking
- **WHEN** an explosion (0.45), a death (0.14) and a player hit (0.28) arrive in one frame at shake 0.3
- **THEN** shake becomes 1 (capped), not 1.17

### Requirement: Shake decay and size
The camera SHALL offset position and look-at by sin(61.3 t) and cos(47.9 t) times shake squared times 0.38 m, and SHALL reduce shake each frame by 8 x dt x shake plus 0.4 x dt; a named fixed camera and a camera snap SHALL reset shake to 0.

#### Scenario: Full shake
- **WHEN** shake is 1
- **THEN** the maximum offset is 0.38 m

#### Scenario: Fade out
- **WHEN** no new shake arrives
- **THEN** shake reaches 0 within about 0.4 s from 1

### Requirement: Hit-stop
The loop SHALL freeze the simulation accumulator for a number of real seconds after these events: enemy kill 0 s (no freeze in practice), enemy crit 0.02 s, player hit 0.025 s; overlapping requests SHALL combine by maximum, and no time accumulates while the freeze counts down.

#### Scenario: Crit
- **WHEN** a crit hit lands
- **THEN** no simulation step runs for the next 0.02 s of real time

#### Scenario: Two requests
- **WHEN** a crit (0.02 s) and a player hit (0.025 s) arrive in one frame
- **THEN** the freeze is 0.025 s

### Requirement: Flash and pulse
A player hit SHALL raise the screen flash to at least 0.22 in crimson (0xd1123f) and the colour-shift pulse to 0.6; an enemy crit SHALL raise the pulse to 0.35; an explosion SHALL raise the flash to 0.18 in amber (0xffb347). Flash SHALL fall by 1.8 per second and pulse by 2.5 per second, and the shift SHALL also carry 0.25 times friction share.

#### Scenario: Player hit
- **WHEN** the player is hit
- **THEN** flash is 0.22 and fades to 0 in about 0.12 s

#### Scenario: Explosion
- **WHEN** an explosion event arrives
- **THEN** the flash colour is set to amber and flash is at least 0.18

### Requirement: Reduced motion
With reduced motion on, the loop SHALL add no shake and no hit-stop; flash and pulse SHALL still apply. In test mode (`?test=1`) the motion helpers SHALL behave as reduced motion.

#### Scenario: Setting on
- **WHEN** reduced motion is on and an explosion arrives
- **THEN** shake and hit-stop stay 0 and flash rises to 0.18

#### Scenario: Test mode
- **WHEN** the page boots with `?test=1`
- **THEN** a hit squash is skipped and the enemy rests at its base scale

### Requirement: Hit squash
A non-lethal hit on an enemy rig SHALL squash and stretch its root scale (amplitude 0.11 over 150 ms, or 0.18 over 220 ms on a crit); a killing hit SHALL NOT start a squash.

#### Scenario: Killing blow
- **WHEN** a hit has killed true
- **THEN** no squash starts and no flinch starts

#### Scenario: Normal hit
- **WHEN** a non-crit hit lands on a living enemy
- **THEN** x and z scale 1.11 times base and y 0.90 times base ease back over 150 ms

### Requirement: Dodge afterimages
On quality tiers mid and high, the player SHALL leave up to 3 ghost copies during a dodge, one every 4 simulation steps, each additive, cyan (0x18e0d0) and fading over 0.22 s from opacity 0.8; the low tier SHALL create none.

#### Scenario: Roll on high tier
- **WHEN** the player dodges for 24 steps on the high tier
- **THEN** a ghost spawns at each tick divisible by 4, reusing the 3 ghosts in turn, and at most 3 are visible

#### Scenario: Low tier
- **WHEN** the tier is low
- **THEN** no ghost objects exist

### Requirement: Floating numbers
Each hit event SHALL spawn a floating HUD number at the hit point, white for enemy hits, amber at 1.5 times size for crits and crimson for player hits, showing the damage rounded to at least 1; each SHALL start 1.9 m above the ground, rise 1.2 m per second and vanish after 0.9 s, with at most 24 alive (the oldest give way), and a level change SHALL clear them.

#### Scenario: Crit number
- **WHEN** an enemy takes 21.4 damage from a crit
- **THEN** an amber "21" appears at 1.5 times size and rises for 0.9 s

#### Scenario: Cap
- **WHEN** a 25th number is spawned while 24 live
- **THEN** the oldest is removed

### Requirement: Other floating texts
A pickup SHALL spawn a cyan text (the item name, or "+amount kind") at the pickup point; a compliance or friction change of at least 1 in size SHALL spawn a signed text with its reason at the player (compliance amber, friction magenta, both 0.9 times size). The decayed interface SHALL prefix damage numbers with a delta sign.

#### Scenario: Compliance
- **WHEN** a compliance event with delta 4 and reason "kill" arrives
- **THEN** an amber text "+4 kill" appears at the player

#### Scenario: Small delta
- **WHEN** a friction event has delta 0.4
- **THEN** no text spawns

### Requirement: Summary table not used by the loop
The module `src/game/feedback.ts` SHALL hold a table of per-event hit-stop (steps), shake and flash that tests check; the game loop SHALL NOT call it and uses the constants of `GAME` instead. The view-side label pool in `view/actors/labels.ts` SHALL likewise be unused by the loop.

#### Scenario: Table value
- **WHEN** `feedbackFor` is called with a boss death event
- **THEN** it returns hit-stop 4, shake 0.85 and a white flash of 0.3

#### Scenario: Loop
- **WHEN** a boss dies in play
- **THEN** the loop applies only the death shake of 0.14
