# player-movement Specification

## Purpose

How the character K-04 walks, dodges and follows a click.

## Requirements

### Requirement: Walking speed and acceleration
The player SHALL move at a top speed of 7.8 m/s multiplied by one plus the move speed percentage of the stat sheet, reach top speed from rest in 2 steps and stop from top speed in 2 steps. The body SHALL be a circle of radius 0.4 m that never overlaps wall hexes or solid props and slides along them.

#### Scenario: Walk east for one second
- **WHEN** moveX is 1 for 60 steps on open floor from rest
- **THEN** the player's x grew by 7.735 m plus or minus 0.05 m

#### Scenario: Release stops within two steps
- **WHEN** the player walks at top speed and all move keys are released
- **THEN** speed is 0 after 2 steps and the extra distance covered is 0.065 m plus or minus 0.01 m

#### Scenario: Diagonal is not faster
- **WHEN** moveX is 1 and moveZ is 1 for 60 steps
- **THEN** the distance covered equals the straight-line distance of the single-axis case within 0.05 m

#### Scenario: Move speed stat applies
- **WHEN** the stat sheet holds moveSpeedPct 9 and the player holds a direction for 30 steps after the ramp
- **THEN** the speed is 8.502 m/s

#### Scenario: Walls stop and slide
- **WHEN** the player runs diagonally into a wall for 120 steps
- **THEN** the circle never overlaps a wall hex and the player slides along the wall at a speed above 0

#### Scenario: Solid props block until broken
- **WHEN** a solid crate stands in a corridor and the player walks into it, then destroys it
- **THEN** the player is blocked before the break and the cell becomes walkable after the break

#### Reference: Walking speed and acceleration

Reference values (no gear, clean floor, one direction held from rest):

| Quantity | Value |
|---|---|
| Top speed | 7.8 m/s, which is 0.13 m per step |
| Speed gain per step while a direction is held | 7.8 / 2 = 3.9 m/s |
| Speed loss per step when released | 7.8 / 2 = 3.9 m/s |
| Distance in the first 60 steps from rest | 7.735 m (0.065 m in the first step, then 0.13 m per step) |
| Distance covered while stopping from top speed | 0.065 m over 2 steps |
| Top speed with +9 percent move speed | 8.502 m/s |
| Top speed with +3 percent move speed | 8.034 m/s |
| Diagonal input (both axes at 1) | still 7.8 m/s, because the intent is normalized |

### Requirement: Movement intent from keys and the camera
The input layer SHALL turn the four move bindings into a world-space intent by using the camera's screen-up and screen-right vectors on the ground. Opposite keys SHALL cancel. The simulation SHALL receive only the intent (moveX east, moveZ south), never raw keys.

#### Scenario: Default camera maps W to north-west
- **WHEN** the camera azimuth is 45 degrees and only W is held
- **THEN** the intent is (-0.707, -0.707) plus or minus 0.01

#### Scenario: Opposite keys cancel
- **WHEN** A and D are held together and nothing else
- **THEN** moveX is 0 and the player does not move

#### Scenario: Rotating the camera keeps screen-relative control
- **WHEN** the camera is rotated by 90 degrees and W is held
- **THEN** the player moves toward the top of the screen, which is world (-1, 0) for azimuth 90 degrees

#### Scenario: Arrow keys equal letters
- **WHEN** ArrowUp is held instead of W
- **THEN** the intent is the same

#### Reference: Movement intent from keys and the camera

Camera basis for azimuth a: forward = (-sin a, -cos a), right = (cos a, -sin a).

| Camera azimuth | W gives (x, z) | D gives (x, z) |
|---|---|---|
| 0 degrees | (0, -1) | (1, 0) |
| 45 degrees (default) | (-0.707, -0.707) | (0.707, -0.707) |
| 90 degrees | (-1, 0) | (0, -1) |
| 180 degrees | (0, 1) | (-1, 0) |

### Requirement: Click-to-move
A right click SHALL set a move goal on the ground. The player SHALL walk to it when no move key is held, using the flow field for goals on floor that are out of sight, and SHALL stop within 0.45 m of it. Any move key SHALL cancel the goal. A goal on a cell that is not walkable SHALL NOT be discarded: the player steers straight toward it so that holding the mouse glides along walls. A goal that the player's own cell cannot reach SHALL be cleared.

#### Scenario: Arrive and clear
- **WHEN** moveTo is set to a reachable floor point 10 m away and no move key is held
- **THEN** the player ends within 0.5 m of the point and moveTo is null

#### Scenario: Keys win
- **WHEN** moveTo is set and the player presses D on the way
- **THEN** moveTo becomes null in that step

#### Scenario: Wall goal glides
- **WHEN** moveTo is set to a point inside a wall hex 4 m away
- **THEN** the player walks toward it, never overlaps a wall and ends against the wall

#### Scenario: Path around an obstacle
- **WHEN** a wall separates the player from a goal 6 m away with a gap 4 m to the side
- **THEN** the player reaches the goal without entering the wall

#### Scenario: Close goals go straight
- **WHEN** the goal is within 3 m and in line of sight
- **THEN** the intent points straight at the goal

#### Reference: Click-to-move

| Case | Result |
|---|---|
| Goal 2.0 m away in sight | straight line, goal cleared on arrival |
| Goal 14 m away around a corner | follows the cost field, goal cleared on arrival |
| Goal inside a wall or on a solid prop | straight steering toward it, the body slides along the wall |
| Goal on a walkable cell in a closed pocket | cleared at once |
| Move key pressed on the way | goal cleared, key intent used |
| Dodge pressed on the way | dodge uses the current intent, the goal stays |

### Requirement: Facing and turning
The player SHALL face the movement direction while walking faster than 0.2 m/s and the attack direction while attacking, turning at most 42 rad/s (0.7 rad per step). A dodge SHALL set the facing at once to the roll direction.

#### Scenario: Face the walk
- **WHEN** the player walks south from rest
- **THEN** the facing angle approaches 0 (south) within 3 steps

#### Scenario: Face the aim while attacking
- **WHEN** the player attacks toward a point to the east while walking north
- **THEN** the facing turns toward +90 degrees at 0.7 rad per step

#### Scenario: Dodge sets facing
- **WHEN** the player dodges west
- **THEN** the facing is -90 degrees in the step the dodge starts

### Requirement: Walking out of an attack recovery
Moving during the recovery phase of an attack, without the attack action held, SHALL end the attack at once, put the player in the move state and keep the combo window open.

#### Scenario: Orb-walk
- **WHEN** a direction is held in the recovery phase of an attack and attack is not held
- **THEN** the state becomes move in that step and the next attack within the combo window continues the chain

#### Scenario: Not in wind-up
- **WHEN** a direction is held in the wind-up phase of an attack
- **THEN** the attack continues

### Requirement: Dodge roll motion
A dodge SHALL last 15 steps (0.25 s) and cover 7.8 m along the move intent (the click-to-move direction counts), or toward the pointer's ground point when no intent is held and the pointer is more than 0.2 m away, or along the facing otherwise, multiplied by one plus the dodge distance percentage. The distance per step SHALL be 7.8 times (2 times (15 minus i) minus 1) divided by 225 for step i from 0 to 14, so the roll starts fast and ends slow and sums to exactly 7.8 m.

#### Scenario: Dodge covers 7.8 m
- **WHEN** the player dodges east on open floor with no stats
- **THEN** after 15 steps the player is 7.8 m plus or minus 0.05 m from the start and the state returns to idle

#### Scenario: Roll front-loads distance
- **WHEN** the first 4 steps of a dodge are measured
- **THEN** they sum to 3.605 m plus or minus 0.02 m

#### Scenario: No intent rolls toward the pointer
- **WHEN** the dodge fires with no move key held and the pointer's ground point is 5 m to the west
- **THEN** the roll goes west

#### Scenario: No intent and no pointer rolls forward
- **WHEN** the dodge fires with no move key held, the pointer within 0.2 m of the player, and the player facing south
- **THEN** the roll goes south

#### Scenario: Waders lengthen the roll
- **WHEN** the stat sheet has dodgeDistancePct 6 and the player dodges
- **THEN** the roll covers 8.268 m plus or minus 0.05 m

#### Scenario: Wall cuts the roll short
- **WHEN** a wall stands 3 m away in the roll direction
- **THEN** the player stops at the wall and slides along it, without overlap

#### Reference: Dodge roll motion

| Step i | Distance this step (m) | Total so far (m) |
|---|---|---|
| 0 | 1.005 | 1.005 |
| 1 | 0.936 | 1.941 |
| 2 | 0.867 | 2.808 |
| 3 | 0.797 | 3.605 |
| 13 | 0.104 | 7.765 |
| 14 | 0.035 | 7.800 |

Distance variants: 7.8 m base, 8.268 m with +6 percent, 8.502 m with +9 percent, 8.736 m with +12 percent.

### Requirement: Dodge invulnerability, cooldown and cancel
A dodge SHALL grant 12 steps (0.2 s) of invulnerability starting in the step it fires, so the last 3 steps of the 15-step roll are vulnerable. After a dodge the next one SHALL wait 37 steps from the start of the first (15 roll steps plus 22), the 22 shortened by the cooldown percentage down to a floor of 20 percent of the 22 (rounded). A dodge SHALL cancel the wind-up and the recovery of an attack at once. Pressed in the active part, it SHALL start on the first recovery step.

#### Scenario: Iframes cover the first 12 steps
- **WHEN** a strike lands on the player in step 11 of a dodge (the start step is step 0) and another in step 12
- **THEN** the first deals no damage and the second deals damage

#### Scenario: Cooldown spacing
- **WHEN** the dodge action is pressed every step with full energy and no cooldown stat
- **THEN** dodges start at ticks 0, 37 and 74

#### Scenario: Cooldown stat shortens spacing
- **WHEN** the cooldown stat is 12 percent
- **THEN** dodges start 34 steps apart

#### Scenario: Cancel recovery
- **WHEN** a halberd first-combo attack (12 wind-up, 4 active, 14 recovery steps) is in step 20 and the dodge action fires
- **THEN** the state becomes dodge and the attack is dropped

#### Scenario: Cancel wind-up
- **WHEN** the dodge action fires in step 6 of that attack
- **THEN** the state becomes dodge and the swing deals no damage

#### Scenario: Press in the active part
- **WHEN** the dodge action fires on the first active step of that attack
- **THEN** the hit still lands and the dodge starts on the first recovery step

#### Reference: Dodge invulnerability, cooldown and cancel

| Cooldown stat | Cooldown after the roll | Interval between dodge starts |
|---|---|---|
| 0 percent | 22 steps | 37 steps |
| 12 percent | 19 steps | 34 steps |
| 50 percent | 11 steps | 26 steps |
| 80 percent or more | 4 steps (floor) | 19 steps |

### Requirement: Energy
Energy (shown as Stamina) SHALL start at 100 plus the caffeine stat, regenerate at 16 per second (0.267 per step) except while rolling, grant 10 per kill, and pay 20 per dodge. A dodge that evades an enemy strike in its first 6 steps SHALL give back 15 percent of the maximum once, see `tactical-combat`. A dodge SHALL be refused when energy is below 20.

#### Scenario: Dodge costs 20
- **WHEN** a dodge fires at energy 100
- **THEN** energy is 80 after that step

#### Scenario: Refusal below cost
- **WHEN** the dodge action fires at energy 19.9
- **THEN** the state does not become dodge and energy is unchanged apart from regeneration

#### Scenario: Kills refill
- **WHEN** an enemy dies while energy is 50
- **THEN** energy rises by 10 in that step

#### Scenario: No regeneration while rolling
- **WHEN** a dodge runs for 15 steps and evades no strike
- **THEN** energy rises by 0 during those steps and by 0.267 per step afterwards

#### Scenario: Caffeine raises the cap
- **WHEN** a chest with caffeine 10 is equipped
- **THEN** the energy maximum is 110

#### Reference: Energy

| Situation | Energy result |
|---|---|
| Full 100, one dodge | 80, back to 100 after 75 regeneration steps (90 steps from the dodge start, because the 15 roll steps give none) |
| 15 energy, dodge pressed | refused, state unchanged |
| Chest with +10 caffeine | maximum 110 |

### Requirement: Paint effects on the player
The player SHALL move at 0.6 times speed on ochre paint and 1.25 times speed on cyan paint. Other paint colours SHALL have no effect on speed. Floor paint SHALL apply to the cell under the player's centre. These factors SHALL multiply with the attack factors.

#### Scenario: Cyan speeds
- **WHEN** the player stands on a cyan cell and holds a direction long enough to reach top speed
- **THEN** the speed is 9.75 m/s

#### Scenario: Ochre slows
- **WHEN** the same happens on an ochre cell
- **THEN** the speed is 4.68 m/s

#### Scenario: Crimson is cosmetic
- **WHEN** the player walks over crimson, amber, white or foam cells
- **THEN** the top speed is 7.8 m/s

#### Scenario: Attack slows the body
- **WHEN** the player attacks while holding a direction on clean floor
- **THEN** the speed settles at 2.34 m/s during wind-up and strike and 6.63 m/s during recovery

#### Reference: Paint effects on the player

| Situation | Top speed |
|---|---|
| Clean floor | 7.8 m/s |
| Cyan paint | 9.75 m/s |
| Ochre paint | 4.68 m/s |
| Cyan and +9 percent move speed | 10.63 m/s |
| Attack wind-up or strike (factor 0.3) on clean floor | 2.34 m/s |
| Attack recovery (factor 0.85) on clean floor | 6.63 m/s |
| Attack wind-up on ochre | 1.40 m/s |
| Hit reaction (factor 0.3) | 2.34 m/s |

### Requirement: Hit reaction and knockback
A hit that takes at least 15 percent of maximum health SHALL put the player into the hit state for 10 steps unless the player is attacking or dodging. The hit state SHALL cap movement at 0.3 times speed. Knockback SHALL push the player away from the source by the listed distance unless the hit kills.

#### Scenario: Big hit staggers the player
- **WHEN** the player with 100 maximum health takes 15.0 damage while idle
- **THEN** the state is hit for 10 steps

#### Scenario: Small hit does not
- **WHEN** the player takes 14.9 damage while idle
- **THEN** the state stays idle

#### Scenario: Attack is not interrupted
- **WHEN** a 30 damage hit lands during the player's wind-up
- **THEN** the state stays attack

#### Scenario: Slam throws the player
- **WHEN** an enforcer slam hits the player standing 1 m from its centre in open floor
- **THEN** the player is moved 3.0 m away from the slam centre or until a wall blocks

#### Reference: Hit reaction and knockback

| Source | Knockback (m) |
|---|---|
| Proxy Frame arc | 0.3 |
| Runner lunge | 0.5 |
| Enforcer slam | 3.0 |
| Heretic canister | 0.4 |
| Drone zap | 0.2 |
| Understudy sweep or slam | 2.5 |
| Barrel explosion | 1.5 |

### Requirement: Stillness and footfalls
The simulation SHALL count the steps the player has stood still and SHALL emit a step event every 0.95 m walked, not during a dodge. A step event SHALL mark the surface and whether it is wet.

#### Scenario: Footfall spacing
- **WHEN** the player walks 9.5 m at top speed
- **THEN** 10 step events were emitted plus or minus 1

#### Scenario: Wet surfaces
- **WHEN** the player steps on asphalt, flooded floor or any painted cell
- **THEN** the step event has wet true

#### Scenario: Stillness counter
- **WHEN** the player does not move for 240 steps
- **THEN** the still counter is 240 and it is 0 one step after any movement

#### Scenario: Dodge makes no footfalls
- **WHEN** a dodge runs for 16 steps
- **THEN** no step event is emitted during it
