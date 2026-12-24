# weapons Specification

## Purpose

What each weapon does: attack phases, combos, hit areas and special rules.

## Requirements

### Requirement: Attack phases and attack speed
Every attack SHALL run wind-up, active and recovery in order, with the hit or shot on the first active step. Each phase length SHALL be the class value divided by one plus the attack speed percentage, rounded and never below 1. The percentage SHALL be the sheet's attack speed plus 3 per kill in the current streak, capped at 36. An attack SHALL start only from idle or move, aimed in the direction fixed at the start.

#### Scenario: Class timings before attack speed
- **WHEN** the class timings in steps (wind-up, active, recovery) are read
- **THEN** halberd attacks 1 and 2 are 12, 4, 14 and attack 3 is 14, 6, 18; baton attacks 1 and 2 are 5, 3, 6 and attack 3 is 6, 3, 9; the shotgun is 4, 1, 26 and the rifle 8, 1, 18 for every attack

#### Scenario: Starter weapon timings
- **WHEN** the starter weapons' attack speeds are applied
- **THEN** the Rebar Pole-Cannon (-25 percent) takes 16, 5, 19 (40 steps) for attack 1 and 19, 8, 24 (51) for attack 3; the Shock Baton (+20 percent) 4, 3, 5 (12) and 5, 3, 8 (16); the Pneumatic Shotgun 4, 1, 26 (31); the Telephoto Rifle (-35 percent) 12, 2, 28 (42)

#### Scenario: Streak speeds attacks up
- **WHEN** the kill streak is 4 and the sheet attack speed is 0
- **THEN** the attack speed percentage is 12 and a baton attack 1 takes 4, 3, 5 steps; at streak 12 or more the bonus stays 36

#### Scenario: Halberd timing
- **WHEN** a player with a starter Rebar Pole-Cannon presses attack once on open floor
- **THEN** the swing event comes 16 steps after the press and the attack ends 40 steps after the press

#### Scenario: Baton timing
- **WHEN** a player with a starter Shock Baton presses attack once
- **THEN** the swing event comes 4 steps after the press and the attack ends after 12 steps

#### Scenario: Attack speed affix shortens phases
- **WHEN** a +10 percent attack speed affix is added to the Rebar Pole-Cannon (-15 percent in total)
- **THEN** the first attack takes 14, 5, 16 steps, 35 in all

#### Scenario: Cannot start while rolling
- **WHEN** the attack action is held during a dodge
- **THEN** no attack starts until the dodge state ends

#### Scenario: Aim direction is fixed at the start
- **WHEN** the pointer moves 90 degrees during the wind-up of a swing
- **THEN** the swing event's angle is the angle at the press

### Requirement: Three-hit combo chain
Each weapon SHALL have a chain of three attacks. A new attack that starts within 24 steps after the previous one ended, or while attack is held at the end of the previous one, SHALL advance the chain; otherwise it SHALL restart at the first attack. The third attack SHALL be the finisher with a higher multiplier.

#### Scenario: Arcs, ranges and multipliers
- **WHEN** the three attacks of each class are read
- **THEN** the halberd has arcs 150, 150 and 360 degrees, ranges 3.0, 3.0 and 3.2 m, multipliers 1.0, 1.1 and 1.5; the baton arcs 100, 100 and 120 degrees, ranges 1.9, 1.9 and 2.0 m, multipliers 1.0, 1.0 and 1.3; the shotgun a 34 degree cone, range 8 m, multiplier 1.0; the rifle a line of 30 m, multiplier 1.0

#### Scenario: Holding attack chains
- **WHEN** the attack action is held for 130 steps with a starter Rebar Pole-Cannon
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

### Requirement: Sonic Pole-Cannon cleaves and paints
The Sonic Pole-Cannon class SHALL hit every body inside its arc and range, push each by 1.1 m (reduced by the body's stagger resistance), add 24 stagger and damage breakable props in the arc. When it hit at least one enemy it SHALL write a paint streak along the arc at 0.75 times the range, cyan for the first attack, crimson for the second and ochre for the third.

#### Scenario: Hit test
- **WHEN** a body is tested against attack 1 (arc 150 degrees, range 3.0)
- **THEN** it is hit when its centre is within range plus its radius and its direction lies within half the arc plus the angle its radius subtends: a Proxy Frame (radius 0.4) at 3.3 m dead ahead is hit, at 3.5 m it is missed, at 2.0 m and 80 degrees off it is hit, at 100 degrees off it is missed, and with attack 3 (full circle) it is hit

#### Scenario: Push by resistance
- **WHEN** a halberd hit lands on an enforcer and on an elite enforcer
- **THEN** they are pushed 0.64 m and 0.49 m

#### Scenario: Halberd cleaves a group
- **WHEN** three Proxy Frames stand inside the first attack's arc and the attack reaches its active step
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

### Requirement: Arc-Baton builds Static Debt
The Arc-Baton class SHALL swing quickly, add 12 Static Debt per enemy hit and 18 stagger per hit, and detonate when the debt reaches 100 or more. The detonation SHALL reset the debt to 0 and hit every enemy within 3.5 m of the player for 3 times the weapon damage with a crit roll, 100 stagger and 0.8 m of knockback, and emit a static event. The debt SHALL also reset to 0 on respawn.

#### Scenario: Debt per swing
- **WHEN** each swing hits three enemies
- **THEN** the debt after swings 1, 2 and 3 is 36, 72 and 108 and swing 3 detonates and resets it to 0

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
- **WHEN** a Proxy Frame is in range of the detonation
- **THEN** its stagger bar fills at once and it enters the stagger state for 40 steps

#### Scenario: Respawn clears the debt
- **WHEN** the player dies with 60 Static Debt and respawns
- **THEN** the debt is 0

### Requirement: Pneumatic Shotgun burst and knockback
The Pneumatic Shotgun class SHALL fire 9 pellets in a 34 degree cone, each carrying 35 percent of the shot damage, at 30 m/s for 16 steps (about 8 m), each with its own crit roll, 10 stagger and 0.87 m of knockback, and SHALL stop at the first body hit. The shot SHALL leave 26 steps of recovery.

#### Scenario: Pellet spread
- **WHEN** pellet i of 9 is fired
- **THEN** it points at the aim plus (i/8 minus 0.5) times 34 degrees plus a combat-RNG jitter of up to 0.03 rad

#### Scenario: Point blank damage
- **WHEN** all 9 pellets of a sheet damage 14 shot hit a Proxy Frame and an enforcer (armour 4)
- **THEN** a pellet deals 4.9 on the Proxy Frame (44.1 in all) and 3.5 on the enforcer (31.5 in all)

#### Scenario: Nine pellets per shot
- **WHEN** a shotgun fires
- **THEN** a shot event is emitted and 9 pellet projectiles exist in the next step

#### Scenario: Short range
- **WHEN** a target stands 9.5 m from the muzzle
- **THEN** no pellet damages it

#### Scenario: Knockback into a wall
- **WHEN** a Proxy Frame stands 1 m in front of a wall behind it and the blast hits
- **THEN** the Proxy Frame ends against the wall without overlap

#### Scenario: Armour counts once per shot
- **WHEN** nine pellets of 4.9 hit an enforcer
- **THEN** each deals 3.5, because each loses only its share of the armour

#### Scenario: Pellets crit alone
- **WHEN** a shot with 9 hits is repeated 1000 times with 5 percent crit chance
- **THEN** about 450 crits occur in total, one roll per pellet

### Requirement: Telephoto Rifle rewards stillness
The Telephoto Rifle class SHALL fire one round at 60 m/s for 30 steps (30 m) through up to two bodies, with base shot damage for the first hit and 65 percent for the second. Bosses take 55 percent of round damage before armour. The shot damage SHALL ramp from 1.0 times to 2.5 times with the steps the player has stood still, linearly over 240 steps. At 240 still steps or more the stillness crit damage stat SHALL also count.

#### Scenario: Ramp values
- **WHEN** the player has stood still for 0, 60, 120, 180 and 240 steps with a rifle of base 32
- **THEN** the ramp is 1.0, 1.375, 1.75, 2.125 and 2.5 and the shot damage before crit is 32, 44, 56, 68 and 80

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

### Requirement: Rigged Floodlight is an exotic baton
The Rigged Floodlight class SHALL use the Arc-Baton timings, arcs, ranges and Static Debt rules; its own mechanic, the light cone of the third hit, is in capability `floodlight-strobe`. Rigged Floodlight bases SHALL come only from the Fabricator, from tier 5 and 6 weapon rolls (exotic weight 0.5 against 1 for each normal class) and from a tier 4 relic. The Leaking Floodlight adds 30 percent splatter and the Rigged Megaphone 35 percent stagger build-up.

#### Scenario: Rigged Floodlight swings like a baton
- **WHEN** a Rigged Floodlight is equipped and attack is pressed
- **THEN** the first swing's arc is 100 degrees, range 1.9 and wind-up 5 steps

#### Scenario: No exotic from plain tier 1 drops
- **WHEN** 1000 tier 1 weapons are generated without the exotic flag
- **THEN** none is a Rigged Floodlight

#### Scenario: Exotic weight
- **WHEN** 10000 tier 5 weapon classes are rolled without a fixed class
- **THEN** the Rigged Floodlight share is about 11 percent (0.5 of 4.5)

#### Scenario: Splatter stat shows in paint
- **WHEN** a Leaking Floodlight with splatter 30 kills a Proxy Frame whose blob radius rolls 2.0 m
- **THEN** the blob radius is 2.6 m

### Requirement: Unarmed fallback and weapon swap
With no weapon equipped the player SHALL fight with baton timings and half of the baton's base damage (3.5). Equipping a weapon SHALL mark the stat sheet dirty so the new class applies from the next step on. A weapon SHALL be equippable only from the bag and the previous weapon SHALL return to the bag.

#### Scenario: Unarmed damage
- **WHEN** no weapon is equipped and a swing hits an enemy of armour 0
- **THEN** it deals 3.5

#### Scenario: Class changes with the weapon
- **WHEN** the starter Rebar Pole-Cannon is swapped for the starter Pneumatic Shotgun
- **THEN** the player's weapon class is shotgun after one step and the halberd is in the bag

#### Scenario: Unarmed floor
- **WHEN** an unarmed hit meets armour 6
- **THEN** it deals the minimum of 1.0

#### Scenario: Swap needs the item
- **WHEN** an equip command names an item id that is not in the bag
- **THEN** nothing changes

### Requirement: A swing keeps its weapon
A swing that has not struck yet SHALL keep the weapon it began with: its strike SHALL use that weapon's class, damage, stats and effects, and its phase lengths SHALL not change. The next attack SHALL use the new weapon.

#### Scenario: Swap during the wind-up
- **WHEN** the player starts a swing and equips a weapon of another class before it strikes
- **THEN** the strike comes at the planned step with the damage and reach of the first weapon, and the next attack uses the new one

### Requirement: Lens gems
A lens gem socketed in a Rig Frame SHALL add its small stat bonus to the sheet and its effect to the effect set. When more than one paint effect is active the order of precedence SHALL be Industrial Cyan, Monochrome Bleach, Sodium Overdrive.

#### Scenario: Lens effects
- **WHEN** the four lenses are described
- **THEN** Sodium Overdrive leaves amber paint on a critical kill instead of crimson (+5 damage percent at level 1); Chromatic Shearing makes each melee strike deal 40 percent of its damage three times, the first at once and two more 9 steps apart, and the delayed hits cannot crit (+3 crit chance); Industrial Cyan leaves cyan paint on every kill, which speeds the player and makes enemies slide (+4 damage percent); Monochrome Bleach leaves white paint on every kill and multiplies Compliance per kill by 1.5 (+4 damage percent)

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
A cue core socketed in a Rig Frame SHALL add its small stat bonus and its effect.

#### Scenario: Cue effects
- **WHEN** the four cue cores are described
- **THEN** Missed Mark freezes an enemy whose strike meets the player's dodge iframes for 108 steps with a bark, bosses immune (+4 dodge cooldown reduction at level 1); Austerity makes the next pack that wakes after 5 kills within 180 steps fragile (+3 dodge cooldown reduction); Afterimage lets the first ordinary enemy slain stand up again as a harmless decoy for 60 steps, which then bursts into paint of radius 1.6 m, at most once every 240 steps; elites and bosses do not come back (+3 dodge cooldown reduction); Blackout turns the cell of a critical kill into a void tile no paint can overwrite (+3 crit chance)

#### Scenario: Missed Mark freezes
- **WHEN** a Proxy Frame's strike lands during the player's iframes with Missed Mark socketed
- **THEN** the Proxy Frame is frozen for 108 steps and then chases again

#### Scenario: Afterimage leaves a decoy
- **WHEN** an ordinary enemy dies with Afterimage socketed and none in the last 240 steps
- **THEN** a decoy stands there for 60 steps and bursts into paint, cyan with Industrial Cyan, white with Monochrome Bleach and crimson otherwise

#### Scenario: Boss is immune to Missed Mark
- **WHEN** the understudy's strike lands during iframes
- **THEN** it is not frozen

#### Scenario: Austerity arms after five fast kills
- **WHEN** five enemies die within 180 steps with Austerity socketed and then a new pack wakes
- **THEN** every enemy of that pack is fragile and the arming is spent

#### Scenario: Six kills do not arm twice
- **WHEN** ten kills happen within 360 steps
- **THEN** the arming happens after the fifth kill and again after the tenth, never twice per five

#### Scenario: Blackout leaves a void
- **WHEN** a critical kill happens with Blackout and the cell is floor
- **THEN** the cell's paint value is void and later splats do not change it

### Requirement: Relic effects
Tier 4 relics SHALL carry one rule rewrite. Cardboard Decoy SHALL leave a decoy at the start of every dodge that lasts 120 steps (2 s) and draws every enemy within 8 m of it away from the player. Static Debt on a relic SHALL add 8 debt per enemy hit with any weapon, on top of the debt of batons.

#### Scenario: Decoy lifetime
- **WHEN** a dodge with a Cardboard Decoy relic starts at tick T
- **THEN** the decoy exists until tick T+120 and is gone at T+121

#### Scenario: Decoy draws aggro
- **WHEN** a Proxy Frame awake 6 m from the decoy and 7 m from the player is chasing
- **THEN** it walks toward the decoy

#### Scenario: Out of range ignores the decoy
- **WHEN** an awake enemy is 9 m from the decoy
- **THEN** it keeps chasing the player

#### Scenario: Two dodges, two decoys
- **WHEN** the player dodges twice within 120 steps
- **THEN** two decoys exist at the same time
