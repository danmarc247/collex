# feedback-effects Specification

## Purpose

Translate combat events into camera and visual feedback.

## Requirements

### Requirement: Camera shake per event
At full scale the event table assigns 0.08 shake to a regular hit, 0.22 to a critical or elite hit, 0.16 to a normal killing blow, 0.35 to player damage, 0.6 to an explosion, 0.5 to an elite death, 0.85 to the Understudy’s death and 0.9 to player death. The camera SHALL add the largest impulse in the frame to its current shake and cap the result at 1.

#### Scenario: Crit on an enemy
- **WHEN** a hit event with crit true on an enemy arrives
- **THEN** shake rises by 0.22

#### Scenario: Stacking
- **WHEN** an explosion, an ordinary killing blow and a player hit arrive in one frame at shake 0.3
- **THEN** the frame adds 0.6 and shake becomes 0.9

### Requirement: Shake decay and size
The camera SHALL offset position and look-at by sin(61.3 t) and cos(47.9 t) times shake squared times 0.38 m, and SHALL reduce shake each frame by 8 x dt x shake plus 0.4 x dt; a named fixed camera and a camera snap SHALL reset shake to 0.

#### Scenario: Full shake
- **WHEN** shake is 1
- **THEN** the maximum offset is 0.38 m

#### Scenario: Fade out
- **WHEN** no new shake arrives
- **THEN** shake reaches 0 within about 0.4 s from 1

### Requirement: Hit-stop
The loop SHALL hold the real-time accumulator for two 60 Hz steps on critical hits, elite hits and player damage, three on explosions and elite deaths, and four on Understudy or player death. Ordinary hits and kills request zero. Overlapping requests SHALL take the maximum. For six steps after release, the loop SHALL ignore requests of two steps or less.

#### Scenario: Crit
- **WHEN** a crit hit lands
- **THEN** no simulation step runs for the next two 60 Hz frame intervals

#### Scenario: Two requests
- **WHEN** a critical hit and player damage arrive together outside the cooldown
- **THEN** the freeze lasts two steps

### Requirement: Flash and pulse
At default settings a player hit SHALL request a crimson (0xd1123f) flash of 0.25 and a pulse of 0.6. A critical hit SHALL request pulse 0.35 and an explosion SHALL request amber (0xffb347) at 0.22. Each channel takes its frame maximum. The screen SHALL cap opacity at 0.25 and space starts by at least 0.35 s. Flash fades by 1.8 per second and pulse by 2.5 per second. The shift includes 0.25 times friction share.

#### Scenario: Player hit
- **WHEN** the player is hit
- **THEN** flash is 0.25 and fades to 0 in about 0.14 s

#### Scenario: Explosion
- **WHEN** an explosion event arrives
- **THEN** the flash colour is set to amber and flash starts at 0.22

### Requirement: Reduced motion
With reduced motion on, the loop SHALL add no shake and no hit-stop. Flash (capped at 0.15) and pulse SHALL still apply, within the limits of `photosensitive-safety`, unless *Reduce flashing* is on; then they SHALL not apply. In test mode (`?test=1`) the motion helpers SHALL behave as reduced motion.

#### Scenario: Setting on
- **WHEN** reduced motion is on, *Reduce flashing* is off and an explosion arrives
- **THEN** shake and hit-stop stay 0 and flash rises to 0.15

#### Scenario: Reduce flashing on
- **WHEN** *Reduce flashing* is on and an explosion arrives
- **THEN** flash and pulse stay 0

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
With combat text enabled, damage SHALL appear once in world space, rounded to at least one, with distinct critical and player hits. A burst within pool capacity SHALL appear over at most three rendered frames. Level changes and disabling text SHALL discard pending hits.

#### Scenario: Crit number
- **WHEN** an enemy takes 21.4 damage from a crit
- **THEN** one world label reads "CRIT 21!" without a HUD copy

#### Scenario: Cap
- **WHEN** a full pool of hits arrives together
- **THEN** damage labels appear in three batches and clearing the layer cancels any remaining batches

### Requirement: Other floating texts
A pickup SHALL spawn a cyan text (the item name, or "+amount kind") at the pickup point; a compliance or friction change of at least 1 in size SHALL spawn a signed text with its reason at the player (compliance amber, friction magenta, both 0.9 times size). The decayed interface SHALL prefix damage numbers with a delta sign.

#### Scenario: Compliance
- **WHEN** a compliance event with delta 4 and reason "kill" arrives
- **THEN** an amber text "+4 kill" appears at the player

#### Scenario: Small delta
- **WHEN** a friction event has delta 0.4
- **THEN** no text spawns

### Requirement: Event table drives the loop
The game loop SHALL read the event table through `src/game/feedback.ts` and apply the strongest request per channel through the screen feedback handler. HUD labels remain independent of the actor view label pool.

#### Scenario: Table value
- **WHEN** `feedbackFor` is called with a boss death event
- **THEN** it returns hit-stop 4, shake 0.85 and a white flash of 0.3

#### Scenario: Loop
- **WHEN** the Understudy dies in play with default feedback settings
- **THEN** the Understudy’s death requests four steps and shake 0.85, and the screen limits its white flash to 0.25
