# enemies Specification

## Purpose

Every enemy kind: values, behaviour, attacks and elites.

## Requirements

### Requirement: Enemy stats and level scaling
Every enemy kind SHALL have the base stats below. Health and damage SHALL be multiplied by 1 plus 0.12 times (level minus 1). Health SHALL be rounded to a whole number. Damage SHALL stay unrounded until it reaches the player's armour formula.

#### Scenario: Reference values <!-- scenario-id: enemies-enemy-stats-and-level-scaling-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

Base stats (level 1, not elite):

| Kind | Health | Damage | Armour | Speed (m/s) | Radius (m) | Stagger resist | Flies |
|---|---|---|---|---|---|---|---|
| Proxy Frame | 22 | 8 | 0 | 3.2 | 0.40 | 1.0 | no |
| Runner | 14 | 9 | 0 | 5.4 | 0.35 | 0.8 | no |
| Enforcer | 110 | 26 | 4 | 2.2 | 0.60 | 3.0 | no |
| Heretic | 30 | 10 | 0 | 3.0 | 0.40 | 1.0 | no |
| Drone | 10 | 6 | 0 | 4.2 | 0.35 | 0.6 | yes |
| Understudy | 1400 | 30 | 6 | 2.6 | 1.10 | 8.0 | no |

Scaled health and damage, normal and elite (elite: health times 2.6, damage times 1.4, radius times 1.2):

| Kind | Level 1 | Level 3 | Level 6 | Level 12 | Level 26 |
|---|---|---|---|---|---|
| Proxy Frame | 22 / 8.0 ; elite 57 / 11.2 | 27 / 9.9 ; 71 / 13.9 | 35 / 12.8 ; 92 / 17.9 | 51 / 18.6 ; 133 / 26.0 | 88 / 32.0 ; 229 / 44.8 |
| Runner | 14 / 9.0 ; 36 / 12.6 | 17 / 11.2 ; 45 / 15.6 | 22 / 14.4 ; 58 / 20.2 | 32 / 20.9 ; 84 / 29.2 | 56 / 36.0 ; 146 / 50.4 |
| Enforcer | 110 / 26.0 ; 286 / 36.4 | 136 / 32.2 ; 355 / 45.1 | 176 / 41.6 ; 458 / 58.2 | 255 / 60.3 ; 664 / 84.4 | 440 / 104.0 ; 1144 / 145.6 |
| Heretic | 30 / 10.0 ; 78 / 14.0 | 37 / 12.4 ; 97 / 17.4 | 48 / 16.0 ; 125 / 22.4 | 70 / 23.2 ; 181 / 32.5 | 120 / 40.0 ; 312 / 56.0 |
| Drone | 10 / 6.0 ; 26 / 8.4 | 12 / 7.4 ; 32 / 10.4 | 16 / 9.6 ; 42 / 13.4 | 23 / 13.9 ; 60 / 19.5 | 40 / 24.0 ; 104 / 33.6 |
| Understudy | 1400 / 30.0 ; 3640 / 42.0 | 1736 / 37.2 ; 4514 / 52.1 | 2240 / 48.0 ; 5824 / 67.2 | 3248 / 69.6 ; 8445 / 97.4 | 5600 / 120.0 ; 14560 / 168.0 |

Each cell reads "health / damage ; elite health / elite damage". The foundry boss is generated as an elite at level 3, so its field values are 4514 health and 52.1 damage.

Enemy level per scene: tenement 1, foundry 3, scene `stacks` 3. The level of a campaign Zone comes from `xp-leveling`.

#### Scenario: Level three Proxy Frame
- **WHEN** a Proxy Frame of level 3 is spawned
- **THEN** its health is 27 and its raw damage is 9.92

#### Scenario: Elite enforcer at level 3
- **WHEN** an elite enforcer of level 3 is spawned
- **THEN** its health is 355, its raw damage is 45.136 and its radius is 0.72 m

#### Scenario: Player outruns most kinds
- **WHEN** the player runs at 6.2 m/s from a runner chasing at 5.4 m/s
- **THEN** the distance grows by 0.8 m per second

### Requirement: Shared behaviour states
Every enemy SHALL move through the states idle, chase, windup, strike, recover, stagger, frozen and dead. A sleeping enemy SHALL stay in idle. An awake enemy with a target SHALL chase it until it can attack, then telegraph, strike, recover and chase again after a cooldown. Stagger SHALL interrupt a wind-up. When the player is dead or absent awake enemies SHALL return to idle.

#### Scenario: Reference values <!-- scenario-id: enemies-shared-behaviour-states-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

```mermaid
stateDiagram-v2
  [*] --> idle: spawned asleep
  idle --> chase: pack wakes
  chase --> windup: cooldown 0, in reach, line of sight
  windup --> strike: wind-up steps done
  strike --> recover: active steps done
  recover --> chase: recover steps done, cooldown set
  chase --> stagger: stagger bar at 100
  windup --> stagger: stagger bar at 100
  recover --> stagger: stagger bar at 100
  stagger --> chase: 12 steps, elites and bosses 40
  chase --> frozen: Freeze Dodge Cue
  frozen --> chase: 108 steps
  chase --> idle: player dead or absent
  chase --> dead: health 0
  windup --> dead: health 0
  dead --> [*]: corpse, then foam
```

Attack timing per kind (steps; 60 steps are one second). The shortest gap is wind-up plus the longer of 1 and active minus 1, plus recover, plus cooldown. An attack that takes more than 8 % of the health of a character at the enemy's level (affixes, deeper floors) warns for at least 30 steps, and every strike of an elite for at least 39, see `combat-fairness`.

| Kind | Wind-up (telegraph) | Active | Recover | Cooldown | Shortest gap between telegraph events | Wind-up in seconds |
|---|---|---|---|---|---|---|
| Proxy Frame | 20 | 3 | 18 | 40 | 80 | 0.33 |
| Runner | 30 | 8 | 24 | 50 | 111 | 0.50 |
| Enforcer | 36 | 3 | 30 | 60 | 128 | 0.60 |
| Heretic | 24 (plus 40 flight) | 1 | 30 | 90 | 145 | 0.40 (1.07 to impact) |
| Drone | 18 | 1 | 20 | 70 | 109 | 0.30 |
| Understudy | 40, 34 or 50 by attack | 4, 21 or 1 | 40, 36 or 30 | 50 | varies | 0.57, 0.67 or 0.83 |

#### Scenario: Every strike is telegraphed
- **WHEN** any enemy begins an attack
- **THEN** a telegraph event with the attack shape and `steps` equal to its wind-up is emitted at least 18 steps before the damaging step

#### Scenario: Stagger cancels the strike
- **WHEN** a lesser enemy is staggered 5 steps into its wind-up
- **THEN** it does not strike, returns to chase after 12 steps, and its next strike has a marker of its own

#### Scenario: Cooldown spaces attacks
- **WHEN** a Proxy Frame stands next to a player who does not move
- **THEN** telegraph events come at least 80 steps apart

#### Scenario: Dead player calms the room
- **WHEN** the player dies
- **THEN** every awake enemy is in idle within one step

#### Scenario: Frozen is not hit-stunned twice
- **WHEN** a frozen enemy is hit
- **THEN** it stays frozen for the rest of its 108 steps

### Requirement: Proxy Frame
The Proxy Frame SHALL be the basic melee body. It SHALL start a swing when the distance to the target is at most 2.0 m (engage 1.4 plus the target's radius 0.4 plus half its own radius 0.2), telegraph a 90 degree arc of reach 1.6 m for 20 steps, and hit once on the first strike step if the player's circle is inside the arc. A hit SHALL push the player 0.3 m. It SHALL accelerate at 25 percent of the velocity gap per step.

#### Scenario: Reference values <!-- scenario-id: enemies-stand-in-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Timeline (steps after the telegraph) | What happens |
|---|---|
| 0 | telegraph event: arc 90 degrees, range 1.6, steps 20 |
| 20 | strike: damage 8.0 times level factor if the player is inside the arc |
| 22 | recover begins |
| 40 | recover ends, chase resumes with a cooldown of 40 |
| 80 | earliest next telegraph |

#### Scenario: Swing hits inside the arc
- **WHEN** the player stands still 1.5 m in front of a Proxy Frame when its strike lands
- **THEN** the player takes 8.0 at armour 0 and is pushed 0.3 m

#### Scenario: Swing misses behind
- **WHEN** the player moved 2 m to the side of the Proxy Frame during the wind-up
- **THEN** no damage is dealt

#### Scenario: Wind-up length
- **WHEN** a telegraph event is emitted at tick T
- **THEN** the strike happens at tick T+20

#### Scenario: Crowd at a door
- **WHEN** eight Proxy Frames chase the player through a 2 m door
- **THEN** after 300 steps no two of them overlap by more than 20 percent of the smaller radius

### Requirement: Runner
The Runner SHALL be a fast body that lunges. It SHALL approach along a curve, offset by 0.5 rad to one fixed side while farther than 4 m, begin the wind-up when within about 3.8 m, telegraph a 30 degree line of 3.6 m for 30 steps, and then cover 3.4 m in the 8 active steps (0.425 m per step). It SHALL damage the player once per lunge when the player's circle is inside that line and within 0.9 m plus the player's radius of it. During recovery it SHALL back away at 0.6 times its speed.

#### Scenario: Reference values <!-- scenario-id: enemies-runner-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Quantity | Value |
|---|---|
| Speed | 5.4 m/s (0.09 m per step) |
| Lunge speed | 25.5 m/s |
| Damage | 9.0 times level factor, push 0.5 m |
| Hit window | 8 steps of the lunge, one hit per lunge |
| Recovery | 24 steps backing away, then 50 steps cooldown |

#### Scenario: Lunge hits once
- **WHEN** a runner lunges through the player's position for the 8 active steps
- **THEN** the player takes damage exactly once

#### Scenario: Dodging the lunge
- **WHEN** the player's iframes cover the step in which the lunge first touches the player
- **THEN** the player takes no damage and the runner ends its lunge up to 3.4 m beyond its start

#### Scenario: Runner flanks
- **WHEN** a runner is 8 m from the player
- **THEN** its heading differs from the straight line by about 0.5 rad

#### Scenario: Backs away
- **WHEN** a runner is in its recovery state
- **THEN** it moves away from the player at up to 3.2 m/s (0.6 times 5.4)

### Requirement: Enforcer
The Enforcer SHALL be a slow, armoured slammer. It SHALL begin when the distance is at most 3.3 m, telegraph a full circle of radius 2.6 m centred 1.6 m in front of it for 36 steps, and hit once on the first strike step if the player's circle overlaps that circle. A hit SHALL push the player 3.0 m. The Enforcer SHALL have armour 4 and resist knockback and stagger.

#### Scenario: Reference values <!-- scenario-id: enemies-enforcer-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Quantity | Value |
|---|---|
| Wind-up | 36 steps (0.6 s) |
| Slam centre | 1.6 m in front of the body, fixed at the start of the wind-up |
| Slam radius | 2.6 m plus the player's 0.4 m |
| Damage | 26 at level 1, 45.1 elite at level 3 |
| Recover | 30 steps, cooldown 60 |
| Time to kill with a level 1 halberd finisher | 4 hits without crit (32.0 each) |

#### Scenario: Slam is a circle
- **WHEN** the player stands 2.9 m from the slam centre and in another case 3.1 m
- **THEN** the player takes damage at 2.9 m (the limit is 2.6 plus the radius 0.4, which is 3.0 m) and none at 3.1 m

#### Scenario: Slam throws far
- **WHEN** the slam hits a player 1 m from the slam centre with open floor behind
- **THEN** the player is moved 3.0 m directly away from the slam centre

#### Scenario: Slam centre is fixed
- **WHEN** the player runs behind the enforcer during the wind-up
- **THEN** the slam lands on the old centre in front of the enforcer and misses the player

#### Scenario: Slow body is outrun
- **WHEN** the player walks away at 6.2 m/s
- **THEN** the enforcer, at 2.2 m/s, falls 4 m behind per second

### Requirement: Heretic
The Heretic SHALL be a ranged canister thrower that keeps a band of 7 to 10 m from its target. It SHALL begin a throw when within 12 m with a line of sight, aim at the target's position at the start of the wind-up, telegraph a circle of radius 2.0 m on that point for 24 plus 40 steps, and land a canister 64 steps after the telegraph. The canister SHALL damage the player when it lands if the player's circle overlaps the pool, and SHALL leave an ochre pool of radius 2.0 m either way.

#### Scenario: Reference values <!-- scenario-id: enemies-heretic-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Quantity | Value |
|---|---|
| Wind-up | 24 steps |
| Flight | 40 steps (0.67 s) to the aimed point |
| Telegraph steps | 64, the full time to impact |
| Pool | radius 2.0 m of ochre paint, slows walkers to 0.6 times |
| Damage | 10 times level factor on landing |
| Keep band | backs away below 7 m, holds position between 7 and 10 m, advances above 10 m |
| Cooldown | 90 steps |

#### Scenario: Throw is dodgeable by walking
- **WHEN** the player walks 3 m away from the aimed point during the 64 steps
- **THEN** the canister lands without damage and the pool stays

#### Scenario: Pool slows
- **WHEN** an enemy or the player walks into the ochre pool
- **THEN** its top speed is 0.6 times normal

#### Scenario: Keeps distance
- **WHEN** the player advances to 5 m of a heretic
- **THEN** the heretic backs away until it is at least 7 m away or blocked

#### Scenario: Aim is fixed at the start
- **WHEN** the player moves 6 m during the wind-up
- **THEN** the canister lands on the position at the start of the wind-up

### Requirement: Drone
The Drone SHALL be a flying ranged body that ignores floor paint. It SHALL keep a band of 5 to 7 m from its target, strafe sideways at 0.6 of its speed while inside the band, back away below 5 m, begin a shot at 9 m or less with a line of sight, telegraph a thin 8 degree line of 9 m for 18 steps and fire one zap that flies 14 m/s for at most 39 steps. A zap SHALL damage the player on contact unless the player has iframes, in which case it passes through.

#### Scenario: Reference values <!-- scenario-id: enemies-drone-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Quantity | Value |
|---|---|
| Health | 10, one hit from any starter weapon |
| Damage | 6.0 times level factor, push 0.2 m |
| Zap | speed 14 m/s, range 9 m, radius 0.25 m |
| Cooldown | 70 steps |
| Paint | no effect on its speed or turning |

#### Scenario: One hit kills
- **WHEN** a level 1 drone is hit by a starter halberd attack
- **THEN** it dies (24 is more than 10)

#### Scenario: Zap passes through iframes
- **WHEN** a zap reaches the player during a dodge's first 11 steps
- **THEN** no damage is dealt and the zap continues

#### Scenario: Ignores ochre
- **WHEN** a drone flies over ochre paint
- **THEN** its speed is unchanged

#### Scenario: Range check
- **WHEN** the player stands 9.5 m from a drone
- **THEN** the drone closes in before it telegraphs

### Requirement: Understudy
The Understudy SHALL be the boss of the foundry's boss room. It SHALL alternate a triple slam and a wide sweep, summon four Proxy Frames at 60 percent and again at 30 percent of its health, and pause with a bark when the player leaves its 14 m leash. It SHALL be immune to Freeze Dodge Cue. The generator SHALL place it as an elite in the foundry's boss room. The boss a campaign Zone summons SHALL NOT be an elite; its health and damage come from the floor of that Zone.

#### Scenario: Reference values <!-- scenario-id: enemies-understudy-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Attack | Wind-up | Active | Recover | Shape | Damage |
|---|---|---|---|---|---|
| Sweep | 40 | 4 | 40 | 200 degree arc, reach 4 m | 30 times level times 1.4 |
| Triple slam | 34 | 21 | 36 | three circles of radius 1.8 m at 2.0, 4.4 and 6.8 m in front, struck on active steps 0, 10 and 20 | same |
| Summon | 50 | 1 | 30 | four Proxy Frames on a ring of 3 m, awake, at the boss's level | none |

Order: the first attack is the slam, then sweep, slam, sweep and so on. A pending summon replaces the next attack and is followed by a sweep. Telegraph events of the slam come as three events with steps 34, 44 and 54.

At level 3 as elite the boss has 4514 health and deals 52.1 per hit with armour 6, knockback 2.5 m. Leash: once the player has been within 14 m, leaving 14 m makes the boss idle for 90 steps and emit the bark "...line?". Summon bark: "Places, everyone."

#### Scenario: First attack is the slam
- **WHEN** the boss first attacks
- **THEN** three telegraph events with steps 34, 44 and 54 are emitted

#### Scenario: Summons at sixty percent
- **WHEN** the boss's health first falls to 60 percent of its maximum
- **THEN** its next attack is a summon that spawns four awake Proxy Frames and emits the bark

#### Scenario: Second summon
- **WHEN** the boss's health first falls to 30 percent
- **THEN** a second summon follows and no third summon happens

#### Scenario: Leash pause
- **WHEN** the player runs beyond 14 m after being closer
- **THEN** the boss idles for 90 steps and emits the bark "...line?"

#### Scenario: Freeze Dodge Cue does nothing
- **WHEN** the boss strikes into the player's iframes with Freeze Dodge Cue socketed
- **THEN** it is not frozen

### Requirement: Packs sleep and wake together
Enemies SHALL spawn asleep in packs with a random facing. A pack SHALL wake together, in one step, when any sleeping member is within 9 m of the player with a clear line of sight, or when any member takes damage. A `wake` event SHALL carry the pack id, the centroid and the count. A waking pack SHALL also wake up to two sleeping packs near its centroid, once and without cascading. Spawn totals and pack sizes per sector are specified in the enemy-ecology capability.

#### Scenario: Pack wakes together
- **WHEN** the player comes within 9 m of one pack member with line of sight
- **THEN** every enemy of the pack is awake after that step and one wake event with the pack's count is emitted

#### Scenario: Walls hide the pack
- **WHEN** the player stands 5 m from a pack behind a solid wall
- **THEN** the pack stays asleep

#### Scenario: Damage wakes
- **WHEN** a shotgun pellet hits a sleeping enemy from beyond 9 m
- **THEN** the pack wakes

#### Scenario: Neighbouring packs may follow
- **WHEN** a pack wakes and a sleeping pack has a member within 10.5 m of its centroid (13.5 m when the waking pack holds a runner or drone)
- **THEN** that pack wakes with probability 0.42 (0.58 with a scout), at most two packs per wake, and the packs it wakes do not wake further packs

#### Scenario: Start is clear
- **WHEN** a sector is generated
- **THEN** no spawn lies within 8 m of the start point

### Requirement: Elites
An elite SHALL have 2.6 times health, 1.4 times damage and 1.2 times body radius, resist knockback by an extra factor of 1.3, drop at least one item and 2.5 times the Scrip (under Hierarchy, what the replaced enemy drops), and be shown with a distinct marker. Elites SHALL appear as leaders of one in four packs, as the guards of the elite or boss room, and by promotion at wake time: each non-elite member of a waking pack becomes elite with probability Friction divided by 400.

#### Scenario: Reference values <!-- scenario-id: enemies-elites-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

| Friction | Promotion chance per member |
|---|---|
| 0 | 0 percent |
| 20 | 5 percent |
| 50 | 12.5 percent |
| 100 | 25 percent |

A pack of 6 waking at Friction 100 has 1.5 promotions on average. A promoted enemy keeps its health share: an enforcer at 50 percent of 110 becomes 143 of 286.

#### Scenario: No Friction no promotion
- **WHEN** 1000 packs of 5 wake at Friction 0 with no elite leaders
- **THEN** no promotion happens

#### Scenario: Promotion at Friction 100
- **WHEN** 4000 non-elite enemies wake at Friction 100
- **THEN** about 1000 become elite

#### Scenario: Promotion keeps the health share
- **WHEN** a damaged enforcer at 55 of 110 health is promoted
- **THEN** its health is 143 of 286

#### Scenario: Elite drops
- **WHEN** an elite dies
- **THEN** at least one item drop is emitted

#### Scenario: Guards gate the exit
- **WHEN** the last enemy of the elite or boss room dies
- **THEN** the exit opens

### Requirement: Crowding and separation
Enemies SHALL not overlap each other or the player. Overlaps SHALL be resolved by a push proportional to the overlap, weighted by mass (radius squared), capped at 0.3 m per step, never through a wall. The player's dodge SHALL pass through enemies without pushing them.

#### Scenario: No stacking
- **WHEN** 120 awake enemies chase the player in a room
- **THEN** after 300 steps no two bodies overlap by more than 20 percent of the smaller radius

#### Scenario: Big pushes small
- **WHEN** an enforcer overlaps a Proxy Frame by 0.3 m
- **THEN** the Proxy Frame moves farther than the enforcer

#### Scenario: Player body blocks
- **WHEN** a Proxy Frame walks into the standing player
- **THEN** it stops at the sum of the radii (0.8 m between centres)

#### Scenario: Dodge ghosts through
- **WHEN** the player dodges through a line of Proxy Frames
- **THEN** no enemy is pushed by the player's body during the roll

### Requirement: Death, corpse and foam
An enemy at zero health SHALL emit a death event, paint a blob, roll its drops, raise Compliance and give energy, and then become a corpse for 300 steps (5 s). When the timer ends the corpse SHALL be replaced by one cell of foam paint and a foam event. Corpses SHALL not collide, attack or block.

#### Scenario: Reference values <!-- scenario-id: enemies-death-corpse-and-foam-reference-values -->
- **WHEN** the values of this requirement are read
- **THEN** they are as follows

Kill paint: blob radius is random between 1.5 and 2.5 m times (1 plus splatter percentage), written as crimson unless a lens changes the colour; only floor cells, a minimum of one cell, never over a void cell.

| Splatter stat | Blob radius range | Cells at radius 2.0 (area about 12.6) |
|---|---|---|
| 0 | 1.5 to 2.5 m | about 12 to 13 cells |
| 10 (starter halberd) | 1.65 to 2.75 m | larger |
| 60 (paradox tier 6) | 2.4 to 4.0 m | up to about 50 cells |

#### Scenario: Corpse lasts five seconds
- **WHEN** an enemy dies at tick T
- **THEN** the corpse exists until tick T+300 and a foam event is emitted at T+300

#### Scenario: Foam marks the cell
- **WHEN** the corpse dissolves on a floor cell without void paint
- **THEN** that cell's paint value is foam

#### Scenario: Paint stays
- **WHEN** an enemy is killed and 600 more steps pass
- **THEN** the cells painted at the kill are still set

#### Scenario: Death rolls loot and rating
- **WHEN** a Proxy Frame dies
- **THEN** a scrip drop is emitted, the kill counter rises by one and energy rises by 10

### Requirement: Large-radius Ring-2 collision
`resolve()` and `circleFree()` SHALL test Ring-2 hex neighbors whenever body radius exceeds `HEX_R` so `1.1 m` bosses never clip into diagonal walls or pillars.

#### Scenario: Large-radius boss resolves diagonal Ring-2 hex walls without clipping
- **GIVEN** an `understudy` boss (`r = 1.1 m`) positioned near a diagonal Ring-2 wall hex
- **WHEN** `circleFree()` and `resolve()` evaluate the boss position
- **THEN** Ring-2 overlap is detected and resolved outside the wall

### Requirement: Doorway-safe boss routing
Bosses (`understudy`) SHALL not fall through to the narrow-corridor flow field when `bossDirection()` has reached the closest wide cell.

#### Scenario: Boss routing never jams into a 1-cell corridor when wide path terminates
- **GIVEN** an `understudy` boss chasing a player standing inside a 1-cell corridor
- **WHEN** `bossDirection()` reaches the closest wide cell and returns `false`
- **THEN** `tactics` does not fall through to the narrow flow field and does not wedge the boss into the 1-cell doorway

### Requirement: Obstacle-aware movement, attacks and spawns
Enemy direct-seek, flank, rally, and corridor patrols SHALL verify `isLineClear`, projectiles and enemy strikes SHALL respect wall `lineOfSight`, boss summons and loot drops SHALL stay on unobstructed walkable cells, and level generation SHALL reject unpassable `0.62 m` prop pinches.

#### Scenario: Boss summons, loot drops, and projectiles respect solid walls
- **GIVEN** an enemy or boss near a thin solid wall
- **WHEN** `summonAround`, `spawnDrops`, or a wall-skimming projectile executes
- **THEN** summons and drops stay on clear walkable cells on the origin side and projectiles do not hit targets behind solid walls
