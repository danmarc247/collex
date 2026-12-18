## ADDED Requirements

### Requirement: Item base stats scale with level and tier
The base damage, armour and retention of an item SHALL be the base definition's value times (1 plus 0.15 times (item level minus 1)) times the tier multiplier, rounded to a whole number and never below 1. Item level SHALL be clamped to 1 through 99. Tier multipliers SHALL be 1.00, 1.08, 1.18, 1.30, 1.45 and 1.60 for tiers 1 to 6. All other base stats SHALL be fixed per base.

| Item level | Rebar Halberd damage, tiers 1 / 3 / 5 / 6 | Shock Baton damage, tiers 1 / 3 / 5 / 6 | Utility Coat retention, tiers 1 / 3 / 5 / 6 |
|---|---|---|---|
| 1 | 24 / 28 / 35 / 38 | 9 / 11 / 13 / 14 | 20 / 24 / 29 / 32 |
| 5 | 38 / 45 / 56 / 61 | 14 / 17 / 21 / 23 | 32 / 38 / 46 / 51 |
| 10 | 56 / 67 / 82 / 90 | 21 / 25 / 31 / 34 | 47 / 55 / 68 / 75 |
| 20 | 92 / 109 / 134 / 148 | 35 / 41 / 50 / 55 | 77 / 91 / 112 / 123 |

Other bases for reference at level 1, tier 1: Pneumatic Shotgun 14, Telephoto Rifle 32, Conduit Halberd 27, Long-Lens Rifle 36, Kevlar Rig armour 12, Hi-Vis Vest retention 35.

#### Scenario: Level one tier one is the base
- **WHEN** a level 1 tier 1 Rebar Halberd is generated
- **THEN** its base damage stat is 24

#### Scenario: Level and tier multiply
- **WHEN** a level 5 tier 3 Rebar Halberd is generated
- **THEN** its base damage stat is 45 (24 times 1.6 times 1.18, rounded)

#### Scenario: Level clamp
- **WHEN** an item of level 150 is generated
- **THEN** its level is 99 and its stats use level 99

#### Scenario: Fixed stats do not scale
- **WHEN** a Rebar Halberd of any level is generated
- **THEN** its attack speed stat is -25 and its splatter stat is 10

### Requirement: Calibration raises base stats
Each calibration level SHALL add 6 percent of the base value of damage, armour and retention, up to 15 levels (a factor of 1.90). Calibration SHALL NOT change affix values, gem values or any other stat. The calibrated value SHALL NOT be rounded before it is summed into the stat sheet.

| Calibration | Factor | Rebar Halberd L1 T1 damage | Level 5 tier 3 halberd (45) |
|---|---|---|---|
| 0 | 1.00 | 24.0 | 45.0 |
| 3 | 1.18 | 28.3 | 53.1 |
| 5 | 1.30 | 31.2 | 58.5 |
| 10 | 1.60 | 38.4 | 72.0 |
| 15 | 1.90 | 45.6 | 85.5 |

#### Scenario: Calibration three
- **WHEN** a halberd with base damage 45 has calibration 3
- **THEN** its calibrated damage in the sheet is 53.1

#### Scenario: Affixes are not calibrated
- **WHEN** the same halberd also carries a flat damage affix of 4
- **THEN** the sheet damage is 57.1, not 57.82 (which would be 4.72 if the affix were calibrated too)

#### Scenario: Cap
- **WHEN** a calibrate command is applied to an item at 15
- **THEN** calibration stays 15 and nothing is spent

#### Scenario: Calibration of armour and retention
- **WHEN** a Utility Coat (armour 8, retention 20) is at calibration 10
- **THEN** its sheet armour is 12.8 and its retention is 32.0

### Requirement: The stat sheet
The stat sheet SHALL be the sum, over the six equipped items, of calibrated base stats, affix values and the stats of socketed gems. Flat stats SHALL add. Percentage stats SHALL add together and be applied once. The player's maximum health SHALL be 100 plus the retention total, and maximum energy 100 plus the caffeine total. The sheet SHALL be recomputed in the step after any equipment, socket or calibration change.

| Item | Contribution |
|---|---|
| Starter Rebar Halberd | damage 24, attack speed -25 percent, splatter 10 percent |
| Utility Coat L1 T1 | armour 8, retention 20 |
| Plastic Visor L1 T1 | armour 3, detection 1 |
| Rubber Treads L1 T1 | armour 3, move speed 3 percent |
| Sum of those four | damage 24, armour 14, retention 20, detection 1, move speed 3, attack speed -25, splatter 10; maximum health 120 |

#### Scenario: Sum of four items
- **WHEN** the four items above are equipped
- **THEN** the sheet shows armour 14, retention 20 and maximum health 120

#### Scenario: Health rises with retention
- **WHEN** a chest piece with retention 20 is equipped at 100 of 100 health
- **THEN** maximum health is 120 and current health is 120

#### Scenario: Unequip lowers the maximum
- **WHEN** that chest piece is unequipped at 120 of 120 health
- **THEN** maximum health is 100 and current health is at most 100

#### Scenario: Percentages add before multiplying
- **WHEN** two affixes give +10 percent and +5 percent damage on a 30 damage weapon
- **THEN** the weapon damage is 30 times 1.15, which is 34.5

### Requirement: The damage pipeline
Damage from the player to an enemy SHALL be computed in this order, with these stages and no others: (1) weapon damage: the summed flat damage of the sheet, or the class base damage when the sheet has none (halved when no weapon is equipped), times one plus the damage percentage; (2) the attack multiplier: combo multiplier, projectile share and the rifle stillness ramp; (3) the critical hit roll; (4) the target's defence: either the fragile factor 1.65 or the subtraction of the flat armour; (5) a floor of 1 and rounding to one decimal. Leech SHALL be applied from the final amount.

```mermaid
flowchart LR
  A[Sheet damage sum<br/>calibrated base + flat affixes + gems] --> B[times 1 + damagePct]
  B --> C[times combo mult<br/>times projectile share<br/>times rifle still ramp]
  C --> D{Crit roll<br/>5 + critPct percent}
  D -- yes --> E[times 1.5 + critDamagePct/100<br/>+ still bonus for rifle]
  D -- no --> F
  E --> F{Target fragile?}
  F -- yes --> G[times 1.65<br/>armour ignored]
  F -- no --> H[minus target armour]
  G --> I[floor 1, round 0.1]
  H --> I
  I --> J[Leech: leechPct of amount returned]
```

Note on order: calibration happens in the sheet, before affixes are summed, and applies only to base stats. A conditional affix SHALL add to its stat only while its condition holds; the conditions are listed in the requirement on conditional affixes.

#### Scenario: Order of stages
- **WHEN** a weapon of sheet damage 40 with +10 percent damage, combo multiplier 1.5, a crit of 1.5 and an enemy of armour 4 is evaluated
- **THEN** the result is ((40 times 1.1) times 1.5) times 1.5 minus 4, which is 95.0

#### Scenario: Unarmed base
- **WHEN** no weapon is equipped
- **THEN** stage one uses 3.5 (half of 7)

#### Scenario: Class base when the sheet is empty
- **WHEN** a hand-built weapon item with damage 0 is equipped
- **THEN** stage one uses the class base damage times the percentage

#### Scenario: Rounding
- **WHEN** the final amount before rounding is 7.34 and in a second case 7.36
- **THEN** the hit events carry 7.3 and 7.4

#### Scenario: Floor
- **WHEN** the final amount is below 1 after armour
- **THEN** the hit event carries exactly 1.0

### Requirement: Critical hits
The player SHALL roll a critical hit for every damage instance except delayed Chromatic Shearing hits. The chance SHALL be 5 percent plus the crit stat of the sheet. The multiplier SHALL be 1.5 plus (crit damage stat plus, for the rifle at 240 still steps or more, the stillness crit stat) divided by 100. The roll SHALL use the combat RNG domain.

| Crit chance stat | Chance | Crit damage stat | Multiplier |
|---|---|---|---|
| 0 | 5 percent | 0 | 1.50 |
| 8 (weapon affix) | 13 percent | 25 | 1.75 |
| 13 (weapon 8, visor 3, gem 2) | 18 percent | 10 | 1.60 |
| 20 | 25 percent | 100 | 2.50 |
| Rifle, 240 still steps, stillCritPct 40 | 5 percent | 40 | 1.90 |

Expected damage multiplier of a crit setup: 1 plus chance times (multiplier minus 1). For 13 percent and 1.75 it is 1.0975.

#### Scenario: Base chance
- **WHEN** 10000 hits are rolled with no crit stat
- **THEN** about 500 are critical, within 5 sigma

#### Scenario: Crit multiplier
- **WHEN** a critical hit of pre-crit damage 24 lands with crit damage stat 25
- **THEN** the amount before armour is 42.0

#### Scenario: Shearing tail does not crit
- **WHEN** Chromatic Shearing schedules two delayed hits
- **THEN** both are non-critical regardless of the first hit

#### Scenario: Still bonus needs a rifle
- **WHEN** a baton wielder with stillCritPct 40 stands still for 300 steps
- **THEN** the crit multiplier is 1.5

#### Scenario: Deterministic rolls
- **WHEN** the same seed and actions run twice
- **THEN** the same hits are critical

### Requirement: Target defence
Enemy armour SHALL be a flat subtraction from each damage instance. A fragile enemy SHALL ignore its armour and take 1.65 times damage instead. The final amount SHALL be at least 1. Enemy armour values: stand-in 0, runner 0, drone 0, heretic 0, enforcer 4, understudy 6.

| Pre-armour damage | Armour 0 | Armour 4 | Armour 6 | Fragile (any armour) |
|---|---|---|---|---|
| 24.0 | 24.0 | 20.0 | 18.0 | 39.6 |
| 36.0 | 36.0 | 32.0 | 30.0 | 59.4 |
| 9.6 | 9.6 | 5.6 | 3.6 | 15.8 |
| 4.9 | 4.9 | 1.0 | 1.0 | 8.1 |
| 3.5 | 3.5 | 1.0 | 1.0 | 5.8 |

#### Scenario: Flat subtraction
- **WHEN** a hit of 36.0 meets an enforcer of armour 4
- **THEN** the amount is 32.0

#### Scenario: Fragile ignores armour
- **WHEN** a hit of 24.0 meets a fragile enforcer
- **THEN** the amount is 39.6

#### Scenario: Floor of one
- **WHEN** a pellet of 4.9 meets armour 6
- **THEN** the amount is 1.0

#### Scenario: Fragile stays on the pack
- **WHEN** a pack of 5 is made fragile by Budget Cut
- **THEN** all five take the 1.65 factor until they die

### Requirement: Conditional affixes
Conditional affixes SHALL add to their stat only while their condition holds at the moment of the hit or the frame: Crit vs. Staggered adds crit chance against a target in the stagger state; Damage vs. Elites adds damage percentage against an elite target; Crit Damage while standing still adds crit damage for the rifle at 240 still steps or more; Armour while standing in paint adds armour while the cell under the player has any paint; Move Speed for 2 s after a dodge adds move speed for 120 steps after a dodge starts.

| Affix | Range at level 1 | Example roll | Effect on a 24 damage hit |
|---|---|---|---|
| Damage vs. Elites | 8 to 18 percent | 12 | 26.9 against an elite, 24.0 against a normal enemy |
| Crit vs. Staggered | 10 to 22 percent | 18 | crit chance 23 percent against a staggered target, 5 percent otherwise |
| Armour in paint | 3 to 7 | 5 | with base armour 0, armour 5 on painted floor, so damage taken is times 100/105 |
| Move speed after dodge | 4 to 9 percent | 6 | 6.572 m/s for 120 steps after a dodge, 6.2 otherwise |

#### Scenario: Elite bonus only on elites
- **WHEN** a weapon with Damage vs. Elites 12 hits a normal stand-in
- **THEN** the amount is 24.0 and against an elite stand-in it is 26.9

#### Scenario: Staggered target
- **WHEN** a target is in the stagger state and the weapon has Crit vs. Staggered 18
- **THEN** the crit chance is 23 percent

#### Scenario: Paint armour
- **WHEN** the player stands on a crimson cell with Armour in paint 5 and base armour 10
- **THEN** the effective armour is 15 and off paint it is 10

#### Scenario: Dodge window
- **WHEN** a dodge started 119 steps ago and the affix is Move Speed after dodge 6
- **THEN** the bonus still applies and at 121 steps it does not

### Requirement: Damage taken by the player
Damage to the player SHALL be the enemy's raw damage times 100 divided by (100 plus the player's armour), rounded to one decimal and never below 1. Iframes SHALL negate all damage. Damage SHALL lower health to a floor of 0, and zero SHALL kill the player.

| Armour | Share taken | 8.0 raw (stand-in L1) | 11.2 raw (runner L3) | 26.0 raw (enforcer L1) | 45.1 raw (elite enforcer L3) | 52.1 raw (boss L3) |
|---|---|---|---|---|---|---|
| 0 | 100.0 percent | 8.0 | 11.2 | 26.0 | 45.1 | 52.1 |
| 5 | 95.2 percent | 7.6 | 10.6 | 24.8 | 43.0 | 49.6 |
| 10 | 90.9 percent | 7.3 | 10.1 | 23.6 | 41.0 | 47.3 |
| 20 | 83.3 percent | 6.7 | 9.3 | 21.7 | 37.6 | 43.4 |
| 40 | 71.4 percent | 5.7 | 8.0 | 18.6 | 32.2 | 37.2 |
| 100 | 50.0 percent | 4.0 | 5.6 | 13.0 | 22.6 | 26.0 |

#### Scenario: Armour 20 against an elite slam
- **WHEN** an elite foundry enforcer's slam of raw damage 45.136 hits a player of armour 20
- **THEN** the player takes 37.6

#### Scenario: Armour never reaches immunity
- **WHEN** the player has armour 500 and a stand-in of raw damage 8 hits
- **THEN** the amount is 1.3 (8 times 100 / 600 rounded) and never below 1.0

#### Scenario: Iframes negate
- **WHEN** a hit arrives in step 5 of a dodge
- **THEN** the amount is 0 and no hit event for the player is emitted

#### Scenario: Death at zero
- **WHEN** a hit takes health from 12 to 0
- **THEN** a playerDeath event is emitted and the flow is dead

### Requirement: Stagger and knockback
Every damage instance on a living enemy SHALL add stagger equal to the weapon's stagger value times (1 plus the stagger percentage) divided by the enemy's stagger resistance. At 100 or more the enemy SHALL enter the stagger state for 40 steps and the bar SHALL reset to 0. Knockback SHALL be the weapon's knockback divided by the square root of the stagger resistance, and divided again by 1.3 for elites. Frozen enemies SHALL build no stagger.

| Enemy | Stagger resistance |
|---|---|
| Stand-in | 1 |
| Runner | 0.8 |
| Drone | 0.6 |
| Heretic | 1 |
| Enforcer | 3 |
| Understudy | 8 |

| Weapon (stagger stat of the base) | Stagger per hit | Hits to stagger a stand-in | Hits to stagger an enforcer |
|---|---|---|---|
| Shock Baton (+25 percent) | 22.5 | 5 | 14 |
| Rebar Halberd (none) | 24 | 5 | 13 |
| Pneumatic Shotgun pellet (+15 percent) | 11.5 | 9 pellets | 27 pellets |
| Telephoto Rifle (none) | 30 | 4 | 10 |
| Static Debt detonation | 100 | 1 | 3 |

#### Scenario: Baton staggers a stand-in in five hits
- **WHEN** a Shock Baton (base stagger 18, stat +25 percent) hits a stand-in 5 times
- **THEN** the stand-in enters the stagger state on the fifth hit

#### Scenario: Armoured bodies resist
- **WHEN** the same baton hits an enforcer
- **THEN** 14 hits are needed (7.5 per hit)

#### Scenario: Stagger lasts 40 steps
- **WHEN** an enemy enters the stagger state at tick T
- **THEN** it does not attack or move until tick T+40

#### Scenario: Knockback of a halberd
- **WHEN** a halberd hit pushes a stand-in, an enforcer and an elite enforcer
- **THEN** the pushes are 1.10 m, 0.64 m and 0.49 m

#### Scenario: Frozen does not stagger
- **WHEN** a frozen enemy is hit
- **THEN** its stagger bar stays unchanged

### Requirement: Leech
Leech SHALL return the leech percentage of the final damage amount to the player as health, capped at maximum health, for melee hits, projectile hits and delayed Shearing hits. Static Debt detonations and barrel explosions SHALL NOT leech.

#### Scenario: Three percent of a big hit
- **WHEN** the player with leech 3 deals 113.5
- **THEN** health rises by 3.4 (3.405 before display rounding)

#### Scenario: Cap at maximum
- **WHEN** health is 99.5 of 100 and a hit returns 3.4
- **THEN** health is 100

#### Scenario: No leech on explosions
- **WHEN** a barrel explosion damages enemies with leech 3 on the sheet
- **THEN** the player's health does not change

#### Scenario: Dead players do not heal
- **WHEN** the player's health is 0
- **THEN** leech adds nothing

### Requirement: Worked damage examples
The rulebook SHALL carry numeric examples that tests reproduce exactly. In each table "Pre" is the amount before the crit roll, "Crit" the multiplier applied when the roll succeeds, "Defence" the armour subtracted or the fragile factor, and "Final" the amount of the hit event.

**Example A: starter halberd on a stand-in.** Sheet damage 24, no percentage, combo attack 1 (multiplier 1.0), stand-in armour 0.

| Roll | Pre | Crit | Defence | Final | Result |
|---|---|---|---|---|---|
| No crit | 24.0 | 1.0 | 0 | 24.0 | stand-in (22 health) dies |
| Crit | 24.0 | 1.5 | 0 | 36.0 | dies |

**Example B: halberd finisher on an enforcer.** Sheet 24, attack 3 (multiplier 1.5), enforcer level 1 (health 110, armour 4).

| Roll | Pre | Crit | Defence | Final | Hits to kill at that rate |
|---|---|---|---|---|---|
| No crit | 36.0 | 1.0 | -4 | 32.0 | 4 (110 / 32 = 3.4) |
| Crit | 36.0 | 1.5 | -4 | 50.0 | 3 |

**Example C: a Contraband halberd at level 5.** Base 45 (level 5, tier 3), calibration 3, flat damage affix +4, damage affix +10 percent, crit damage affix +20, attack 2 (multiplier 1.1), foundry enforcer (level 3, armour 4).

| Stage | Value |
|---|---|
| Calibrated base | 45 times 1.18 = 53.1 |
| Plus flat affix | 57.1 |
| Times 1.10 | 62.81 |
| Times combo 1.1 | 69.091 |
| No crit, minus 4 | 65.1 |
| Crit multiplier 1.5 + 0.20 = 1.70 | 117.4547 |
| Crit, minus 4 | 113.5 |

**Example D: shotgun against a stand-in and an enforcer.** Sheet damage 14, share 0.35 per pellet.

| Target | Per pellet | Crit pellet | 9 pellets, no crit |
|---|---|---|---|
| Stand-in | 4.9 | 7.4 | 44.1 |
| Enforcer (armour 4) | 1.0 (0.9 floored) | 3.4 (7.35 minus 4 rounds to 3.4) | 9.0 |

**Example E: rifle still versus moving, on the foundry boss (armour 6).** Sheet 32, share 2.2.

| Situation | Ramp | Pre | Crit multiplier | Final no crit | Final crit |
|---|---|---|---|---|---|
| Moving | 1.0 | 70.4 | 1.5 | 64.4 | 99.6 |
| Still 120 steps | 1.75 | 123.2 | 1.5 | 117.2 | 178.8 |
| Still 240 steps | 2.5 | 176.0 | 1.9 | 170.0 | 328.4 |

**Example F: Budget Cut fragile pack.** Sheet 24, attack 1.

| Target | No crit | Crit |
|---|---|---|
| Normal enforcer | 20.0 | 32.0 |
| Fragile enforcer | 39.6 | 59.4 |

**Example G: Chromatic Shearing against armour.** Sheet 24, attack 1, share 0.4 per part, three parts.

| Target armour | Per part | Total |
|---|---|---|
| 0 | 9.6 | 28.8 |
| 4 | 5.6 | 16.8 |
| 6 | 3.6 | 10.8 |

**Example H: Static Debt detonation.** Shock Baton sheet 9, multiplier 3, no combo multiplier.

| Target armour | Final |
|---|---|
| 0 | 27.0 |
| 4 | 23.0 |
| 6 | 21.0 |

**Example I: unarmed against the boss.** Base 3.5, armour 6: 3.5 minus 6 is below 1, so the final is 1.0.

**Example J: damage taken.** Elite foundry enforcer slam, raw 26 times 1.24 times 1.4 = 45.136.

| Player armour | Taken |
|---|---|
| 0 | 45.1 |
| 8 (Utility Coat) | 41.8 |
| 20 | 37.6 |
| 40 | 32.2 |

**Example K: conditional affix.** Sheet 24, Damage vs. Elites 12 percent, attack 1.

| Target | Final |
|---|---|
| Normal stand-in | 24.0 |
| Elite stand-in (armour 0) | 26.9 (24 times 1.12 = 26.88) |

#### Scenario: Example A
- **WHEN** a starter halberd attack 1 hits a level 1 stand-in with no crit and then with a crit
- **THEN** the hit amounts are 24.0 and 36.0

#### Scenario: Example B
- **WHEN** a starter halberd attack 3 hits a level 1 enforcer with and without a crit
- **THEN** the amounts are 50.0 and 32.0

#### Scenario: Example C
- **WHEN** the described Contraband halberd attack 2 hits a foundry enforcer with and without a crit
- **THEN** the amounts are 113.5 and 65.1

#### Scenario: Example D
- **WHEN** nine pellets of a level 1 Pneumatic Shotgun hit a stand-in and an enforcer without crits
- **THEN** the totals are 44.1 and 9.0

#### Scenario: Example E
- **WHEN** a Telephoto Rifle round hits the foundry boss at 0, 120 and 240 still steps without a crit
- **THEN** the amounts are 64.4, 117.2 and 170.0

#### Scenario: Example F
- **WHEN** a halberd attack 1 hits a normal and a fragile enforcer without a crit
- **THEN** the amounts are 20.0 and 39.6

#### Scenario: Example G
- **WHEN** a Chromatic Shearing strike of base 24 hits armour 0, 4 and 6
- **THEN** the totals are 28.8, 16.8 and 10.8

#### Scenario: Example H
- **WHEN** a detonation of Shock Baton damage 9 hits armour 0 and 4
- **THEN** the amounts are 27.0 and 23.0

#### Scenario: Example I
- **WHEN** an unarmed hit meets the boss
- **THEN** the amount is 1.0

#### Scenario: Example J
- **WHEN** an elite foundry enforcer slam hits players of armour 0, 8, 20 and 40
- **THEN** the amounts are 45.1, 41.8, 37.6 and 32.2

#### Scenario: Example K
- **WHEN** the Damage vs. Elites weapon hits a normal and an elite stand-in
- **THEN** the amounts are 24.0 and 26.9
