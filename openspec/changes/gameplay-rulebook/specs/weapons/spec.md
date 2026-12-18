## ADDED Requirements

### Requirement: Attack phases and attack speed
Every attack SHALL run three phases in order: wind-up, active, recovery. The hit or the shot happens on the first step of the active phase. Each phase length in steps SHALL be the class value divided by one plus the attack speed percentage of the stat sheet, rounded to the nearest whole step and never below 1. The weapon's own base attack speed counts in that percentage. An attack SHALL start only from idle or move, in the aim direction fixed at the start.

Class timings before attack speed (steps at 60 per second):

| Class | Combo | Wind-up | Active | Recovery | Total | Seconds |
|---|---|---|---|---|---|---|
| Halberd | 1 | 12 | 4 | 14 | 30 | 0.50 |
| Halberd | 2 | 12 | 4 | 14 | 30 | 0.50 |
| Halberd | 3 | 14 | 6 | 18 | 38 | 0.63 |
| Baton | 1 | 5 | 3 | 6 | 14 | 0.23 |
| Baton | 2 | 5 | 3 | 6 | 14 | 0.23 |
| Baton | 3 | 6 | 3 | 9 | 18 | 0.30 |
| Shotgun | 1 to 3 | 4 | 1 | 26 | 31 | 0.52 |
| Rifle | 1 to 3 | 8 | 1 | 18 | 27 | 0.45 |

Timings with the base attack speed of the starter weapon of each class:

| Weapon (attack speed) | Combo 1 (wind-up, active, recovery = total) | Combo 3 |
|---|---|---|
| Rebar Halberd (-25 percent) | 16, 5, 19 = 40 | 19, 8, 24 = 51 |
| Rebar Halberd with a +10 percent affix (-15 percent total) | 14, 5, 16 = 35 | 16, 7, 21 = 44 |
| Shock Baton (+20 percent) | 4, 3, 5 = 12 | 5, 3, 8 = 16 |
| Pneumatic Shotgun (0 percent) | 4, 1, 26 = 31 | 4, 1, 26 = 31 |
| Telephoto Rifle (-35 percent) | 12, 2, 28 = 42 | 12, 2, 28 = 42 |

#### Scenario: Halberd timing
- **WHEN** a player with a starter Rebar Halberd presses attack once on open floor
- **THEN** the swing event comes 16 steps after the press and the attack ends 40 steps after the press

#### Scenario: Baton timing
- **WHEN** a player with a starter Shock Baton presses attack once
- **THEN** the swing event comes 4 steps after the press and the attack ends after 12 steps

#### Scenario: Attack speed affix shortens phases
- **WHEN** a +10 percent attack speed affix is added to the Rebar Halberd
- **THEN** the first attack lasts 35 steps

#### Scenario: Cannot start while rolling
- **WHEN** the attack action is held during a dodge
- **THEN** no attack starts until the dodge state ends

#### Scenario: Aim direction is fixed at the start
- **WHEN** the pointer moves 90 degrees during the wind-up of a swing
- **THEN** the swing event's angle is the angle at the press

### Requirement: Three-hit combo chain
Each weapon SHALL have a chain of three attacks. A new attack that starts within 20 steps after the previous one ended, or while attack is held at the end of the previous one, SHALL advance the chain. Otherwise it SHALL restart at the first attack. The third attack SHALL be the finisher with a higher multiplier.

| Class | Arc (1, 2, 3) | Range m (1, 2, 3) | Damage multiplier (1, 2, 3) |
|---|---|---|---|
| Halberd | 150, 150, 360 degrees | 3.0, 3.0, 3.2 | 1.0, 1.1, 1.5 |
| Baton | 100, 100, 120 degrees | 1.9, 1.9, 2.0 | 1.0, 1.0, 1.3 |
| Shotgun | 34 degree cone | 8 | 1.0 |
| Rifle | line | 30 | 1.0 |

#### Scenario: Holding attack chains
- **WHEN** the attack action is held for 130 steps with a starter Rebar Halberd
- **THEN** swing events come at steps 16, 56 and 99 after the first press with arcs of 150, 150 and 360 degrees

#### Scenario: Pause breaks the chain
- **WHEN** the player lets go and presses attack 25 steps after the last attack ended
- **THEN** the new attack is the first of the chain

#### Scenario: Window keeps the chain
- **WHEN** the player presses attack 15 steps after the last attack ended
- **THEN** the new attack is the next one of the chain

#### Scenario: Finisher is stronger
- **WHEN** the three halberd attacks hit the same standing target of armour 0 with no crit and base damage 24
- **THEN** the hits deal 24.0, 26.4 and 36.0

### Requirement: Rebar-Halberd cleaves and paints
The Rebar-Halberd class SHALL hit every body inside its arc and range, push each by 1.1 m (reduced by the body's stagger resistance), add 24 stagger, damage breakable props in the arc and, when it hit at least one enemy, write a paint streak along the arc at 0.75 times the range. The streak colour SHALL be cyan for the first attack, crimson for the second and ochre for the third.

Hit test: a body is hit when its centre is no farther than range plus its radius, and its direction lies within half the arc plus the angle its radius subtends.

| Example | Result |
|---|---|
| Stand-in (radius 0.4) at 3.3 m, dead ahead, attack 1 | hit (3.3 is at most 3.0 plus 0.4) |
| Stand-in at 3.5 m, dead ahead, attack 1 | missed |
| Stand-in at 2.0 m and 80 degrees off the aim line, attack 1 | hit (80 is at most 75 plus 11.5) |
| Stand-in at 2.0 m and 100 degrees off, attack 1 | missed |
| Same stand-in at 100 degrees, attack 3 | hit (full circle) |
| Enforcer (radius 0.6, resist 3) hit | pushed 1.1 divided by 1.73, which is 0.64 m |
| Elite enforcer hit | pushed 0.64 divided by 1.3, which is 0.49 m |

#### Scenario: Halberd cleaves a group
- **WHEN** three stand-ins stand inside the first attack's arc and the attack reaches its active step
- **THEN** all three take damage in that step and a swing event and splat events are emitted

#### Scenario: Streak needs a hit
- **WHEN** the first attack hits nothing
- **THEN** no streak is painted

#### Scenario: Streak colour follows the chain
- **WHEN** a chain of three attacks each hits an enemy
- **THEN** the streaks are cyan, crimson and ochre in that order

#### Scenario: Third attack is a full circle
- **WHEN** enemies stand at 2 m on all four sides and the third attack lands
- **THEN** all four take damage

#### Scenario: Props break
- **WHEN** a crate (health 8) stands inside the arc
- **THEN** one hit of 24 breaks it and a propBreak event is emitted

### Requirement: Shock-Baton builds Static Debt
The Shock-Baton class SHALL swing quickly, add 12 Static Debt per enemy hit and 18 stagger per hit, and detonate when the debt reaches 100 or more. The detonation SHALL reset the debt to 0 and hit every enemy within 3.5 m of the player for 3 times the weapon damage with a crit roll, 100 stagger and 0.8 m of knockback, and emit a static event. The debt SHALL also reset to 0 on respawn. A worn Static Debt relic (weapon or gear) SHALL add 6 debt per enemy hit on top, for every weapon class that swings, so a halberd can detonate and a baton builds 18 per hit.

| Swing | Enemies hit | Debt after | Detonation |
|---|---|---|---|
| 1 | 3 | 36 | no |
| 2 | 3 | 72 | no |
| 3 | 3 | 108 | yes, debt becomes 0 |
| Single target only, hit 9 | 1 | 108 | yes |
| Single target only, hit 8 | 1 | 96 | no |

#### Scenario: Detonation on the ninth hit
- **WHEN** nine single-target hits land with a Shock Baton
- **THEN** the ninth emits a static event with radius 3.5 and the debt is 0

#### Scenario: Debt scales with crowd size
- **WHEN** each swing hits three enemies
- **THEN** the third swing detonates

#### Scenario: Detonation damage
- **WHEN** the detonation fires with weapon damage 9 and no crit
- **THEN** every enemy of armour 0 within 3.5 m takes 27.0

#### Scenario: Detonation staggers
- **WHEN** a stand-in is in range of the detonation
- **THEN** its stagger bar fills at once and it enters the stagger state for 40 steps

#### Scenario: Respawn clears the debt
- **WHEN** the player dies with 60 Static Debt and respawns
- **THEN** the debt is 0

### Requirement: Pneumatic Shotgun burst and knockback
The Pneumatic Shotgun class SHALL fire 9 pellets in a 34 degree cone, each carrying 35 percent of the shot damage, at 30 m/s for 16 steps (about 8 m), each with its own crit roll, 10 stagger and 0.87 m of knockback, and SHALL stop at the first body hit. The shot SHALL leave 26 steps of recovery.

Pellet spread: pellet i of 9 points at aim plus (i/8 minus 0.5) times 34 degrees, plus a random jitter of up to 0.03 rad from the combat RNG.

| Case | Result |
|---|---|
| Point blank on a stand-in, all 9 pellets hit, shot damage 14 | 9 times 4.9 equals 44.1 damage |
| Same on an enforcer (armour 4) | each pellet 0.9, floored to 1.0, total 9.0 |
| Stand-in at 5 m dead ahead, cone is 3.05 m wide there, pellets 0.37 m apart | 3 of 9 pellets hit (body 0.4 plus pellet 0.15 gives a 0.55 m catch radius) |
| Stand-in at 9 m | no pellet reaches it |
| Knockback if all 9 hit a stand-in | up to 7.8 m in total, stopped by walls |

#### Scenario: Nine pellets per shot
- **WHEN** a shotgun fires
- **THEN** a shot event is emitted and 9 pellet projectiles exist in the next step

#### Scenario: Short range
- **WHEN** a target stands 9.5 m from the muzzle
- **THEN** no pellet damages it

#### Scenario: Knockback into a wall
- **WHEN** a stand-in stands 1 m in front of a wall behind it and the blast hits
- **THEN** the stand-in ends against the wall without overlap

#### Scenario: Armour defeats pellets
- **WHEN** nine pellets of 4.9 hit an enforcer
- **THEN** each deals the minimum of 1.0

#### Scenario: Pellets crit alone
- **WHEN** a shot with 9 hits is repeated 1000 times with 5 percent crit chance
- **THEN** about 450 crits occur in total, one roll per pellet

### Requirement: Telephoto Rifle rewards stillness
The Telephoto Rifle class SHALL fire one round at 60 m/s for 30 steps (30 m) through up to two bodies, with 2.2 times the shot damage. The shot damage SHALL ramp from 1.0 times to 2.5 times with the steps the player has stood still, linearly over 240 steps. At 240 still steps or more the stillness crit damage stat SHALL also count.

| Still steps | Ramp multiplier | Rifle 32 base, shot damage | Crit with stillCritPct 40 |
|---|---|---|---|
| 0 (moving) | 1.00 | 70.4 | 105.6 (1.5 times) |
| 60 | 1.375 | 96.8 | 145.2 (1.5 times) |
| 120 | 1.75 | 123.2 | 184.8 (1.5 times) |
| 180 | 2.125 | 149.6 | 224.4 (1.5 times) |
| 240 | 2.50 | 176.0 | 334.4 (1.9 times) |
| 600 | 2.50 | 176.0 | 334.4 |

#### Scenario: Stillness raises damage
- **WHEN** the player stands still for 120 steps and fires, versus firing while moving
- **THEN** the still shot deals 1.75 times the moving shot's pre-armour damage

#### Scenario: Cap at 240 steps
- **WHEN** the player stands still for 600 steps and fires
- **THEN** the multiplier is 2.5, not higher

#### Scenario: Moving resets
- **WHEN** the player moves for one step and fires
- **THEN** the ramp starts again at 1.0

#### Scenario: Pierce hits two
- **WHEN** three enemies stand in a line in front of the muzzle
- **THEN** the round damages the first two and not the third

#### Scenario: Range
- **WHEN** a target stands 31 m away in a straight line of sight
- **THEN** the round expires before it hits

### Requirement: Prop-Tool is an exotic baton
The Prop-Tool class SHALL use the Shock-Baton timings, arcs, ranges and Static Debt rules until its own mechanics are specified. Prop-Tool bases SHALL come only from the Vending Machine, from tier 5 and 6 weapon rolls (exotic weight 0.5 against 1 for each normal class) and from the Union Megaphone relic of tier 4. The two bases differ by stats: the Leaking Floodlight adds 30 percent splatter spread and the Rigged Megaphone 35 percent stagger build-up.

#### Scenario: Prop-Tool swings like a baton
- **WHEN** a Prop-Tool is equipped and attack is pressed
- **THEN** the first swing's arc is 100 degrees, range 1.9 and wind-up 5 steps

#### Scenario: No exotic from plain tier 1 drops
- **WHEN** 1000 tier 1 weapons are generated without the exotic flag
- **THEN** none is a Prop-Tool

#### Scenario: Exotic weight
- **WHEN** 10000 tier 5 weapon classes are rolled without a fixed class
- **THEN** the Prop-Tool share is about 11 percent (0.5 of 4.5)

#### Scenario: Splatter stat shows in paint
- **WHEN** a Leaking Floodlight with splatter 30 kills a stand-in whose blob radius rolls 2.0 m
- **THEN** the blob radius is 2.6 m

### Requirement: Unarmed fallback and weapon swap
With no weapon equipped the player SHALL fight with baton timings and half of the baton's base damage (3.5). Equipping a weapon SHALL mark the stat sheet dirty so the new class applies from the next step on. A weapon SHALL be equippable only from the bag and the previous weapon SHALL return to the bag.

#### Scenario: Unarmed damage
- **WHEN** no weapon is equipped and a swing hits an enemy of armour 0
- **THEN** it deals 3.5

#### Scenario: Class changes with the weapon
- **WHEN** the starter Rebar Halberd is swapped for the starter Pneumatic Shotgun
- **THEN** the player's weapon class is shotgun after one step and the halberd is in the bag

#### Scenario: Unarmed floor
- **WHEN** an unarmed hit meets armour 6
- **THEN** it deals the minimum of 1.0

#### Scenario: Swap needs the item
- **WHEN** an equip command names an item id that is not in the bag
- **THEN** nothing changes

### Requirement: Lens gems
A lens gem socketed in a Rig Frame SHALL add its small stat bonus to the sheet and its effect to the effect set. Effects SHALL act on kill paint and hits as listed. When more than one paint effect is active the order of precedence SHALL be Industrial Cyan, Monochrome Bleach, Sodium Overdrive.

| Lens | Effect | Stat bonus at item level 1 (grows by this per level) |
|---|---|---|
| Sodium Overdrive | A critical kill leaves amber paint instead of crimson | +5 percent damage (0.5) |
| Chromatic Shearing | Each melee strike deals 40 percent of its damage three times, the first at once and two more 9 steps apart (0.15 s); the delayed hits cannot crit | +3 percent crit chance (0.2) |
| Industrial Cyan | Every kill leaves cyan paint, which speeds the player and makes enemies slide | +4 percent damage (0.4) |
| Monochrome Bleach | Every kill leaves white paint and Compliance per kill is multiplied by 1.5 | +4 percent damage (0.4) |

Chromatic Shearing example: base hit 24 on an enemy of armour 0 gives 9.6 + 9.6 + 9.6 = 28.8. On armour 4 each part is 5.6, total 16.8. Shearing therefore loses value against armour.

#### Scenario: Sodium paints amber on a crit kill
- **WHEN** a crit kill happens with Sodium Overdrive socketed and no other paint lens
- **THEN** the splat event's paint is amber

#### Scenario: Non-crit kill stays crimson
- **WHEN** a non-crit kill happens with only Sodium Overdrive
- **THEN** the paint is crimson

#### Scenario: Shearing triple hit
- **WHEN** a strike with Chromatic Shearing hits an enemy of armour 0 with base damage 24
- **THEN** three hits of 9.6 land at ticks T, T+9 and T+18

#### Scenario: Cyan beats bleach
- **WHEN** both Industrial Cyan and Monochrome Bleach are active
- **THEN** kill paint is cyan, and the Compliance bonus of Bleach still applies

#### Scenario: Bleach raises Compliance
- **WHEN** a kill with streak 1 happens with Monochrome Bleach
- **THEN** Compliance rises by 1.333 times 1.5, which is 2.0

### Requirement: Cue cores
A cue core socketed in a Rig Frame SHALL add its small stat bonus and its effect. The four cue cores SHALL behave as listed.

| Cue core | Effect | Stat bonus at level 1 (per level) |
|---|---|---|
| Missed Mark | An enemy whose strike meets the player's dodge iframes freezes for 108 steps (1.8 s) and a bark is emitted; bosses are immune | +4 percent dodge cooldown reduction (0.3) |
| Budget Cut | 5 kills within 180 steps make the next pack that wakes fragile: armour ignored and damage times 1.65 | +3 percent dodge cooldown reduction (0.3) |
| Second Take | When a slain non-elite stand-in, runner, drone or heretic dissolves into foam, a harmless stand-in returns on the spot once; it never moves, attacks, drops loot or counts as a kill, and bursts into a paint blob of 1.6 m when the player touches or hits it | +3 percent dodge cooldown reduction (0.3) |
| Cut to Black | A critical kill turns the kill cell into a void tile that no paint can overwrite | +3 percent crit chance (0.2) |

#### Scenario: Missed Mark freezes
- **WHEN** a stand-in's strike lands during the player's iframes with Missed Mark socketed
- **THEN** the stand-in is frozen for 108 steps and then chases again

#### Scenario: Second Take returns slain trash
- **WHEN** a runner dies with Second Take socketed and its corpse dissolves
- **THEN** one stand-in appears at its place, flagged standIn, and does not move or hurt the player

#### Scenario: Second Take stand-in bursts
- **WHEN** the player touches a returned stand-in, or hits it
- **THEN** it bursts into a paint blob, no kill is counted and no loot drops

#### Scenario: Second Take returns once and only trash
- **WHEN** a returned stand-in bursts, or an elite or enforcer dies with Second Take socketed
- **THEN** nothing returns

#### Scenario: Boss is immune to Missed Mark
- **WHEN** the understudy's strike lands during iframes
- **THEN** it is not frozen

#### Scenario: Budget Cut arms after five fast kills
- **WHEN** five enemies die within 180 steps with Budget Cut socketed and then a new pack wakes
- **THEN** every enemy of that pack is fragile and the arming is spent

#### Scenario: Six kills do not arm twice
- **WHEN** ten kills happen within 360 steps
- **THEN** the arming happens after the fifth kill and again after the tenth, never twice per five

#### Scenario: Cut to Black leaves a void
- **WHEN** a critical kill happens with Cut to Black and the cell is floor
- **THEN** the cell's paint value is void and later splats do not change it

### Requirement: Relic effects
Tier 4 relics SHALL carry one rule rewrite. Cardboard Decoy SHALL leave a decoy at the start of every dodge that lasts 120 steps (2 s) and draws every enemy within 8 m of it away from the player. Static Debt on a relic SHALL be a label only, because batons already build debt.

#### Scenario: Decoy lifetime
- **WHEN** a dodge with a Cardboard Decoy relic starts at tick T
- **THEN** the decoy exists until tick T+120 and is gone at T+121

#### Scenario: Decoy draws aggro
- **WHEN** a stand-in awake 6 m from the decoy and 7 m from the player is chasing
- **THEN** it walks toward the decoy

#### Scenario: Out of range ignores the decoy
- **WHEN** an awake enemy is 9 m from the decoy
- **THEN** it keeps chasing the player

#### Scenario: Two dodges, two decoys
- **WHEN** the player dodges twice within 120 steps
- **THEN** two decoys exist at the same time
