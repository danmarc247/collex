# damage-model Specification

## Purpose

How damage, armor and the values on the character sheet are calculated.

## Requirements

### Requirement: Item base stats scale with level and tier
The base damage, armour and retention of an item SHALL be the base definition's value times (1 plus 0.18 times (item level minus 1)) times the tier multiplier, rounded and never below 1. Item level SHALL be clamped to 1 through 30 and stay fixed at the level the item dropped at. Tier multipliers SHALL be 1.00, 1.14, 1.32, 1.56, 1.88 and 2.35 for tiers 1 to 6. All other base stats SHALL be fixed per base.

#### Scenario: Level one tier one is the base
- **WHEN** a level 1 tier 1 Rebar Hammer is generated
- **THEN** its base damage stat is 24

#### Scenario: Level and tier multiply
- **WHEN** a level 5 tier 3 Rebar Hammer is generated
- **THEN** its base damage stat is 54 (24 times 1.72 times 1.32, rounded)

#### Scenario: Worked values
- **WHEN** Rebar Hammers (damage 24), Shock Batons (damage 9) and Work Coats (retention 20) of tiers 1, 3, 5 and 6 are generated
- **THEN** at level 1 the halberd is 24, 32, 45, 56 and the coat 20, 26, 38, 47; at level 5 the halberd is 41, 54, 78, 97 and the baton 15, 20, 29, 36; at level 10 the halberd is 63, 83, 118, 148 and the coat 52, 69, 99, 123; at level 20 the halberd is 106, 140, 199, 249 and the baton 40, 53, 75, 93

#### Scenario: Level clamp
- **WHEN** an item of level 150 is generated
- **THEN** its level is 30 and its stats use level 30

#### Scenario: Fixed stats do not scale
- **WHEN** a Rebar Hammer of any level is generated
- **THEN** its attack speed stat is -25 and its splatter stat is 10

### Requirement: Calibration raises base stats
Each calibration level SHALL add 6 percent of the base value of damage, armour and retention, up to 15 levels (a factor of 1.90). Calibration SHALL NOT change affix values, gem values or any other stat. The calibrated value SHALL NOT be rounded before it is summed into the stat sheet.

#### Scenario: Calibration three
- **WHEN** a halberd with base damage 54 has calibration 3
- **THEN** its calibrated damage in the sheet is 63.72

#### Scenario: Affixes are not calibrated
- **WHEN** the same halberd also carries a flat damage affix of 4
- **THEN** the sheet damage is 67.72

#### Scenario: Cap <!-- scenario-id: damage-model-calibration-raises-base-stats-cap -->
- **WHEN** a calibrate command is applied to an item at 15
- **THEN** calibration stays 15 and nothing is spent

#### Scenario: Calibration of armour and retention
- **WHEN** a Work Coat (armour 8, retention 20) is at calibration 10
- **THEN** its sheet armour is 12.8 and its retention is 32.0

### Requirement: The stat sheet
The stat sheet SHALL be the sum, over the six equipped items, of calibrated base stats, affix values and the stats of socketed gems. Every stat is added up unconditionally; percentage stats add together and are applied once. The player's maximum health SHALL be max(1, 100 + 12 × (level − 1) + retention), and maximum energy 100 plus the caffeine total. The sheet SHALL be recomputed after any equipment, socket or calibration change.

#### Scenario: Sum of four items
- **WHEN** at character level 1 a Rebar Hammer, Work Coat, Plastic Visor and Rubber Boots, all level 1 tier 1, are equipped
- **THEN** the sheet shows damage 24, armour 14, retention 20, detection 1, move speed 3, attack speed -25, splatter 10 and maximum health 120

#### Scenario: Health rises with retention
- **WHEN** a chest piece with retention 20 is equipped at 100 of 100 health
- **THEN** maximum health is 120 and current health remains 100 so swapping gear cannot heal in combat

#### Scenario: Unequip lowers the maximum
- **WHEN** that chest piece is unequipped at 120 of 120 health
- **THEN** maximum health is 100 and current health is at most 100

#### Scenario: Percentages add before multiplying
- **WHEN** two affixes give +10 percent and +5 percent damage on a 30 damage weapon
- **THEN** the weapon damage is 30 times 1.15, which is 34.5

### Requirement: The damage pipeline
Damage from the player to an enemy SHALL be computed in five stages in this order: weapon damage, attack multiplier, critical roll, target defence, floor and rounding. Weapon damage SHALL be the sheet's flat damage (the class base damage when the sheet has none, halved without a weapon) times (1 plus 0.08 times (character level minus 1)) times (1 plus the damage percentage).

#### Scenario: Stage two and defence
- **WHEN** stage two multiplies by the combo multiplier, projectile share and rifle stillness ramp
- **THEN** stage three rolls the crit, stage four applies either the fragile factor 1.65 or subtracts the flat armour, and stage five floors the result at 1 and rounds it to one decimal

#### Scenario: Order of stages
- **WHEN** a weapon of sheet damage 40 with +10 percent damage, combo multiplier 1.5, a crit multiplier of 1.5 and an enemy of armour 4 is evaluated at character level 1
- **THEN** the result is ((40 times 1.1) times 1.5) times 1.5 minus 4, which is 95.0

#### Scenario: Character level multiplies weapon damage
- **WHEN** the character is level 11 with a sheet damage of 24 and no damage percentage
- **THEN** stage one gives 24 times 1.8, which is 43.2

#### Scenario: Unarmed base
- **WHEN** no weapon is equipped
- **THEN** stage one uses 3.5 (half of the baton base damage 7)

#### Scenario: Class base when the sheet is empty
- **WHEN** a weapon item with damage 0 is equipped
- **THEN** stage one uses the class base damage (halberd 14, baton 7, shotgun 10, rifle 16) times the percentage

#### Scenario: Rounding
- **WHEN** the final amount before rounding is 7.34 and in a second case 7.36
- **THEN** the hit events carry 7.3 and 7.4

#### Scenario: Floor <!-- scenario-id: damage-model-the-damage-pipeline-floor -->
- **WHEN** the final amount is below 1 after armour
- **THEN** the hit event carries exactly 1.0

### Requirement: Critical hits
The player SHALL roll a critical hit for every damage instance that asks for one: melee strikes, projectiles, the first Triple Strike Lens part and the Static Charge detonation, but not the delayed Shearing parts or the kill shockwave. The chance SHALL be 12 percent plus the crit stat. The multiplier SHALL be 1.75 plus (crit damage stat plus, for the rifle at 240 still steps or more, the stillness crit stat) divided by 100. The roll SHALL use the combat RNG domain.

#### Scenario: Base chance
- **WHEN** 10000 hits are rolled with no crit stat
- **THEN** about 1200 are critical, within 5 sigma

#### Scenario: Crit multiplier
- **WHEN** a critical hit of pre-crit damage 24 lands with crit damage stat 25
- **THEN** the amount before armour is 48.0 (24 times 2.00)

#### Scenario: Chance and multiplier table
- **WHEN** the crit stat is 0, 8 or 20 and the crit damage stat is 0, 25 or 100
- **THEN** the chances are 12, 20 and 32 percent and the multipliers 1.75, 2.00 and 2.75

#### Scenario: Shearing tail does not crit
- **WHEN** Triple Strike Lens schedules two delayed hits
- **THEN** both are non-critical regardless of the first hit

#### Scenario: Still bonus needs a rifle
- **WHEN** a baton wielder with stillCritPct 40 stands still for 300 steps
- **THEN** the crit multiplier is 1.75

#### Scenario: Rifle still bonus
- **WHEN** a rifle wielder with stillCritPct 40 and no crit damage stat has stood still for 240 steps
- **THEN** the crit multiplier is 2.15

#### Scenario: Deterministic rolls
- **WHEN** the same seed and actions run twice
- **THEN** the same hits are critical

### Requirement: Target defence
Enemy armour SHALL be a flat subtraction from each attack. An attack that hits in several parts (pellets, Triple Strike Lens, ticks of a channelled skill) SHALL subtract the armour times the damage share of the part. A fragile enemy SHALL ignore its armour and take 1.65 times damage instead. The final amount SHALL be at least 1. Armour values: Proxy Frame 0, runner 0, drone 0, heretic 0, enforcer 4, understudy 6.

#### Scenario: Flat subtraction
- **WHEN** a hit of 36.0 meets an enforcer of armour 4
- **THEN** the amount is 32.0

#### Scenario: Fragile ignores armour
- **WHEN** a hit of 24.0 meets a fragile enforcer
- **THEN** the amount is 39.6

#### Scenario: Floor of one
- **WHEN** a hit of 4.9 meets armour 6
- **THEN** the amount is 1.0

#### Scenario: Armour counts once per attack
- **WHEN** a pellet of 4.9 with the damage share 0.35 meets armour 6
- **THEN** the amount is 2.8

#### Scenario: Fragile stays on the pack
- **WHEN** a pack of 5 is made fragile by Cardboard Pack Cue
- **THEN** all five take the 1.65 factor until they die

### Requirement: Conditional affixes
A conditional affix SHALL add to its stat only while its condition holds at the moment of the hit or the frame. The conditions are: target staggered, target elite, rifle standing still for 240 steps or more, player standing on painted floor, and within 120 steps after a dodge starts.

#### Scenario: Conditions by affix
- **WHEN** the five conditional affixes are described
- **THEN** Crit vs. Staggered adds crit chance, Damage vs. Elites adds damage percentage, Crit Damage while still adds crit damage, Armour in paint adds armour and Move Speed after a dodge adds move speed

#### Scenario: Elite bonus only on elites
- **WHEN** a weapon with Damage vs. Elites 12 hits a normal Proxy Frame
- **THEN** the amount is 24.0 and against an elite Proxy Frame it is 26.9

#### Scenario: Staggered target
- **WHEN** a target is in the stagger state and the weapon has Crit vs. Staggered 18
- **THEN** the crit chance is 30 percent (12 plus 18)

#### Scenario: Paint armour
- **WHEN** the player stands on a crimson cell with Armour in paint 5 and base armour 10
- **THEN** the effective armour is 15 and off paint it is 10

#### Scenario: Dodge window
- **WHEN** a dodge started 119 steps ago and the affix is Move Speed after dodge 6
- **THEN** the bonus still applies and at 121 steps it does not

### Requirement: Damage taken by the player
Damage to the player SHALL be the enemy's raw damage times 100 divided by (100 plus the player's armour), rounded to one decimal and never below 1. Iframes SHALL negate all damage. Damage SHALL lower health to a floor of 0, and zero SHALL kill the player. A hit of at least 15 percent of maximum health SHALL put a player who is not attacking or dodging into the hit state for 10 steps.

#### Scenario: Armour 20 against an elite slam
- **WHEN** an elite foundry enforcer's slam of raw damage 45.136 hits a player of armour 20
- **THEN** the player takes 37.6

#### Scenario: Armour table
- **WHEN** a Proxy Frame (raw 8.0), a runner (raw 11.2) and an enforcer (raw 26.0) hit players of armour 0, 10 and 40
- **THEN** the amounts are 8.0, 11.2, 26.0; 7.3, 10.2, 23.6; and 5.7, 8.0, 18.6

#### Scenario: Armour never reaches immunity
- **WHEN** the player has armour 500 and a Proxy Frame of raw damage 8 hits
- **THEN** the amount is 1.3 (8 times 100 / 600 rounded) and never below 1.0

#### Scenario: Iframes negate
- **WHEN** a hit arrives in step 5 of a dodge
- **THEN** the amount is 0 and no hit event for the player is emitted

#### Scenario: Death at zero
- **WHEN** a hit takes health from 12 to 0
- **THEN** a playerDeath event is emitted and the flow is dead

### Requirement: Stagger and knockback
A hit on a living enemy SHALL add its stagger value times (1 plus the stagger percentage), divided by the enemy's stagger resistance. At 100 the bar SHALL reset and the enemy SHALL stagger: 12 steps for a lesser enemy, also while cold slows it, 40 for an elite or a boss. Knockback SHALL be the hit's knockback divided by the square root of the stagger resistance, and again by 1.3 for elites. Frozen enemies SHALL build no stagger.

#### Scenario: Stagger resistance values
- **WHEN** the resistances of Proxy Frame, runner, drone, heretic, enforcer and understudy are read
- **THEN** they are 1, 0.8, 0.6, 1, 3 and 8

#### Scenario: Baton staggers a Proxy Frame in five hits
- **WHEN** a Shock Baton (base stagger 18, stat +25 percent, so 22.5 per hit) hits a Proxy Frame
- **THEN** the Proxy Frame enters the stagger state on the fifth hit (4 hits give 90)

#### Scenario: Armoured bodies resist
- **WHEN** the same baton hits an enforcer
- **THEN** each hit builds 7.5 and 14 hits are needed

#### Scenario: Stagger lasts 40 steps
- **WHEN** an elite or a boss enters the stagger state at tick T
- **THEN** it does not attack or move until tick T+40

#### Scenario: Flinch of a lesser enemy
- **WHEN** a lesser enemy enters the stagger state at tick T
- **THEN** it does not attack or move until tick T+12

#### Scenario: Knockback of a halberd
- **WHEN** a halberd hit (knockback 1.1) pushes a Proxy Frame, an enforcer and an elite enforcer
- **THEN** the pushes are 1.10 m, 0.64 m and 0.49 m

#### Scenario: Frozen does not stagger
- **WHEN** a frozen enemy is hit
- **THEN** its stagger bar stays unchanged

### Requirement: Leech
Leech SHALL return the leech percentage of the final damage amount to the player as health, capped at maximum health, for melee hits, projectile hits and delayed Shearing hits. Static Charge detonations, kill shockwaves and barrel explosions SHALL NOT leech.

#### Scenario: Three percent of a big hit
- **WHEN** the player with leech 3 deals 113.5
- **THEN** health rises by about 3.4

#### Scenario: Cap at maximum
- **WHEN** health is 99.5 of 100 and a hit returns 3.4
- **THEN** health is 100

#### Scenario: No leech on explosions
- **WHEN** a barrel explosion damages enemies with leech 3 on the sheet
- **THEN** the player's health does not change

#### Scenario: Dead players do not heal
- **WHEN** the player's health is 0
- **THEN** leech adds nothing

### Requirement: Kill shockwave
A player hit that kills an enemy with a critical hit, or that kills an elite, SHALL emit an explosion event and damage every other enemy within 2.5 m of the victim (3.2 m for an elite victim) by max(4, round(amount times 0.32)) (0.45 for an elite victim). The splash SHALL not roll a crit, SHALL knock back 0.65 m, add 35 stagger, follow the normal defence rules, and SHALL NOT cause a further shockwave. Delayed Shearing hits SHALL NOT cause one.

#### Scenario: Crit kill splashes
- **WHEN** a crit kill of amount 42.0 lands on a Proxy Frame with another Proxy Frame 2.0 m away
- **THEN** an explosion event with radius 2.5 is emitted and the second Proxy Frame takes 13.0

#### Scenario: Plain kill does not
- **WHEN** a non-crit kill of a non-elite enemy happens
- **THEN** no explosion event is emitted

#### Scenario: No chain
- **WHEN** the splash kills a Proxy Frame
- **THEN** that kill causes no further shockwave

### Requirement: Worked damage examples
Tests SHALL reproduce these examples exactly. All use character level 1, no damage percentage unless stated, and the crit multiplier 1.75 unless stated.

#### Scenario: Example A, starter halberd on a Proxy Frame
- **WHEN** a starter halberd attack 1 (sheet 24, multiplier 1.0) hits a level 1 Proxy Frame (armour 0)
- **THEN** the amount is 24.0 without a crit and 42.0 with a crit

#### Scenario: Example B, halberd finisher on an enforcer
- **WHEN** a starter halberd attack 3 (multiplier 1.5, pre 36.0) hits a level 1 enforcer (armour 4)
- **THEN** the amounts are 32.0 and, with a crit (63.0), 59.0

#### Scenario: Example C, a Contraband halberd at level 5
- **WHEN** a level 5 tier 3 halberd (base 54, calibration 3, flat damage affix +4, damage affix +10 percent, crit damage affix +20, attack 2 multiplier 1.1) hits a foundry enforcer (armour 4)
- **THEN** the pre-armour value is (54 times 1.18 plus 4) times 1.10 times 1.1, which is 81.941, and the amounts are 77.9 without a crit and 155.8 with a crit (multiplier 1.95)

#### Scenario: Example D, shotgun
- **WHEN** nine pellets of a level 1 Pneumatic Shotgun (sheet 14, share 0.35) hit a Proxy Frame and an enforcer without crits
- **THEN** a pellet deals 4.9 on the Proxy Frame and 3.5 on the enforcer (4 times 0.35 less), totalling 44.1 and 31.5

#### Scenario: Example E, rifle on the foundry boss
- **WHEN** a Scoped Rifle round (sheet 32, share 0.55, armour 6) hits moving, after 120 still steps and after 240 still steps without crits
- **THEN** the amounts are 11.6, 24.8 and 38

#### Scenario: Example F, Cardboard Pack Cue fragile pack
- **WHEN** a halberd attack 1 hits a normal and a fragile enforcer without crits
- **THEN** the amounts are 20.0 and 39.6

#### Scenario: Example G, Triple Strike Lens against armour
- **WHEN** a Shearing strike of base 24 (share 0.4, three parts) hits armour 0, 4 and 6
- **THEN** each part is 9.6, 5.6 and 3.6 and the totals are 28.8, 16.8 and 10.8

#### Scenario: Example H, Static Charge detonation
- **WHEN** a detonation of Shock Baton damage 9 (multiplier 3) hits armour 0 and 4 without a crit
- **THEN** the amounts are 27.0 and 23.0

#### Scenario: Example I, unarmed against the boss
- **WHEN** an unarmed hit (3.5) meets the boss (armour 6)
- **THEN** the amount is 1.0

#### Scenario: Example J, damage taken
- **WHEN** an elite foundry enforcer slam (raw 26 times 1.24 times 1.4 = 45.136) hits players of armour 0, 8, 20 and 40
- **THEN** the amounts are 45.1, 41.8, 37.6 and 32.2

### Requirement: Pause between staggers
For 60 steps after its stagger state a lesser enemy SHALL build no stagger, and no hit, relic or light cone SHALL stagger it. A boss SHALL stay immune for 480 steps, an elite not at all.

#### Scenario: Firm after a flinch
- **WHEN** a lesser enemy is hit without a pause
- **THEN** at least 60 steps lie between the end of one stagger and the start of the next
