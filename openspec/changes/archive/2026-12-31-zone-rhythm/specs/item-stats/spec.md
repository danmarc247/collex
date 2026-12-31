## MODIFIED Requirements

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
