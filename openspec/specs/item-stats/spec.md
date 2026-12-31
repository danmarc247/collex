# item-stats Specification

## Purpose

Define the stats carried by equipment and how they affect the player.

## Requirements

### Requirement: Stat keys
The item model SHALL define exactly these numeric stat keys, which add up over the equipped items: damage, damagePct, armor, retention, caffeine, critPct, critDamagePct, attackSpeedPct, moveSpeedPct, dodgeDistancePct, cooldownPct, stimHealPct, leechPct, splatterPct, scripPct, detection, stillCritPct, staggerPct, resistBurnPct, resistPoisonPct and resistShockPct. Keys SHALL be applied by the systems as listed in the scenarios, and no other stat SHALL exist.

#### Scenario: Offence keys
- **WHEN** the sheet is read by the combat systems
- **THEN** damage and damagePct form the weapon damage, critPct adds to the 12 percent base crit chance, critDamagePct to the 1.75 multiplier, stillCritPct to the multiplier for a rifle standing still 240 steps or more, attackSpeedPct shortens attack phases, staggerPct raises stagger build-up, leechPct returns health from damage and splatterPct enlarges the kill paint blob

#### Scenario: Defence and movement keys
- **WHEN** the sheet is read by the player systems
- **THEN** armor reduces damage taken as 100 over (100 plus armor), retention adds to the 100 base maximum health, caffeine adds to the 100 base maximum energy, moveSpeedPct scales the 7.8 m/s speed, dodgeDistancePct scales the 7.8 m dodge distance and cooldownPct shortens the 28 step dodge cooldown part to at least 20 percent of it

#### Scenario: Economy keys
- **WHEN** drops are rolled and picked up
- **THEN** scripPct raises scrip drops by that percentage and detection widens the pickup magnet by 0.1 m per point

#### Scenario: Flat and percentage keys
- **WHEN** a stat is described in a tooltip
- **THEN** damage, armor, retention, caffeine and detection read as flat numbers and every other key as a percentage

### Requirement: Affix rolls
An item's affixes SHALL be drawn without repeats from the pool allowed for its kind, weapon class and tier, in the counts of its tier, and each value SHALL be rolled uniformly within the affix's range scaled by its growth per level. A paradox affix SHALL roll the affix's maximum times the same scaling times a factor from 2 to 3.5.

#### Scenario: Affix counts
- **WHEN** items of tiers 1 to 6 are generated
- **THEN** they have 0, 1 to 2, 3 to 4, 3 to 4, 4 to 5 and 5 to 6 affixes

#### Scenario: Slot restriction
- **WHEN** an affix is rolled for gloves
- **THEN** it is an affix whose kinds include gloves (for example armour, crit damage, attack speed or dodge distance), never flat damage or retention

#### Scenario: Values scale with level
- **WHEN** a retention affix (8 to 20, growth 0.15) rolls at level 11
- **THEN** its value is between 20 and 50 (the range times 2.5), rounded

#### Scenario: Reroll keeps the group
- **WHEN** an affix is rerolled
- **THEN** a different valid affix id replaces it, a paradox stays paradox, and the item's value is recomputed; with no alternative the reroll fails

### Requirement: Base stats and calibration
A weapon or armour base SHALL scale its damage, armour and retention with item level and tier, and every other base stat SHALL stay fixed. Calibration SHALL raise damage, armour and retention by 6 percent of their base per level up to 15, unrounded in the sheet.

#### Scenario: Scaled and fixed stats
- **WHEN** a level 10 tier 3 Scoped Rifle is generated
- **THEN** its damage is round(32 times 2.62 times 1.32), which is 111, and its attack speed -35 and standing crit 40 are unchanged

#### Scenario: Calibration factor
- **WHEN** an item is calibrated to 0, 5 and 15
- **THEN** its base damage, armour and retention are multiplied by 1.00, 1.30 and 1.90

### Requirement: Equipment
The player SHALL have six equipment slots (weapon, head, chest, gloves, boots, lanyard) and a bag of 40 items. Equipping a bag item SHALL put it in its slot and return the previous occupant to the bag at the same position; unequipping SHALL need a free bag place.

#### Scenario: Swap
- **WHEN** an equip command names a bag item whose slot is occupied
- **THEN** the item is equipped and the old one takes its bag position

#### Scenario: Full bag
- **WHEN** the bag holds 40 items and an unequip command is issued
- **THEN** nothing changes

#### Scenario: Unknown item
- **WHEN** an equip command names an id not in the bag, or a gem, or the prop brick
- **THEN** nothing changes

### Requirement: Salvage and value
Salvaging an item SHALL yield Alloy & Bolts (the `tape` currency) equal to round((1 plus 0.75 times level) times the tier yield) plus its calibration level, at least 1, with tier yields 2, 4, 8, 15, 28 and 50. An item's sale value SHALL be its computed value as in the tier rules; the shop price SHALL be that value times the buy markup rounded up.

#### Scenario: Tier yields
- **WHEN** level 1 items of tiers 1 to 6 with calibration 0 are salvaged
- **THEN** they yield round(1.75 times 2, 4, 8, 15, 28, 50), which is 4, 7, 14, 26, 49 and 88

#### Scenario: Level and calibration add
- **WHEN** a level 10 tier 3 item with calibration 4 is salvaged
- **THEN** it yields round(8.5 times 8) plus 4, which is 72

#### Scenario: Value recomputed after changes
- **WHEN** an item is calibrated, rerolled or socketed
- **THEN** its value is recomputed from tier, level, affix count and calibration

### Requirement: Rarity colours
The six tiers SHALL have one colour each, defined once as `TIER_COLORS` in `src/sim/items/tuning.ts`. Every surface that shows a tier SHALL take its colour from there and SHALL also show the tier without colour.

#### Scenario: Colour of each tier
- **WHEN** the tier colours are read
- **THEN** Common is `#E8E8E8`, Uncommon `#36D96A`, Rare `#3B8CFF`, Epic `#B455FF`, Legendary `#FF8A1F` and Artifact `#FF2442`
