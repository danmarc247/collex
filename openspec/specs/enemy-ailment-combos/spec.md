# enemy-ailment-combos Specification

## Purpose

Burn, poison, shock and cold on enemies: how they build up, what they do, which pairs set off a combo and what bosses are spared.

## Requirements

### Requirement: Enemy Elemental Buildup and Decay
The simulation SHALL support elemental buildup and decay for enemy entities across `burn`, `poison`, `shock`, and `cryo`, scaling incoming buildup by enemy resistance and decaying buildup after a delay without re-application.

#### Scenario: Hitting an enemy with an electric attack increases its shock buildup gauge by the weapon's elemental power value
- **GIVEN** an active enemy entity with zero shock buildup
- **WHEN** an attack with shock power `25` hits the enemy
- **THEN** the enemy shock buildup gauge equals `25`

#### Scenario: When no elemental damage is received for a specified delay, the buildup gauge decays at a fixed rate per simulation step
- **GIVEN** an enemy entity with partial poison buildup
- **WHEN** `step()` runs for `decayDelaySteps` plus `10` steps without poison buildup
- **THEN** the poison buildup gauge is strictly lower than its initial partial value

### Requirement: Threshold Activation and Debuffs
When an enemy elemental buildup gauge reaches `100%`, the simulation SHALL activate the corresponding ailment, applying periodic damage over time or speed reduction.

#### Scenario: Reaching 100% burn buildup triggers the burn status, dealing periodic damage over time on fixed tick cadences
- **GIVEN** an enemy entity receiving burn buildup until threshold is crossed
- **WHEN** `step()` advances through tick intervals
- **THEN** enemy HP decreases by the deterministic burn DoT amount

#### Scenario: Reaching 100% cryo buildup applies movement and attack speed reduction
- **GIVEN** an enemy entity whose cryo buildup reaches threshold
- **WHEN** the enemy acts in subsequent simulation steps
- **THEN** its movement and action speed are reduced by `50%`

### Requirement: Cross-Elemental Combo Detonations
The simulation SHALL detect interacting status pairs on enemy entities and trigger deterministic cross-elemental combo detonations: Burn + Shock $\rightarrow$ Overload blast; Poison + Burn $\rightarrow$ Volatile Slag cloud; Cryo + Impact $\rightarrow$ Shatter burst. Combos SHALL be locked in Sector I until character level 7; from Sector II on they work at every level.

#### Scenario: Applying shock to a burning enemy triggers an Overload blast that deals AoE damage to nearby entities
- **GIVEN** an enemy entity with an active `burn` status
- **WHEN** `applyAilmentBuildup` triggers `shock` activation
- **THEN** an Overload combo event is emitted and nearby entities take AoE energy damage

#### Scenario: Applying burn to a poisoned enemy spawns a Volatile Slag cloud dealing persistent area damage
- **GIVEN** an enemy entity with an active `poison` status
- **WHEN** `applyAilmentBuildup` triggers `burn` activation
- **THEN** a Volatile Slag cloud entity is spawned at the enemy position

#### Scenario: Applying a heavy impact or physical hit to a frozen (cryo) enemy triggers a Shatter burst
- **GIVEN** an enemy entity with active `cryo` status
- **WHEN** a heavy physical impact hit lands on the enemy
- **THEN** a Shatter burst event is emitted, dealing bonus damage scaled to enemy health

#### Scenario: Locked at the start
- **WHEN** a level 6 character sets off a pair of ailments in Sector I, and then the same pair in Sector II
- **THEN** there is no combo in Sector I and there is one in Sector II; at level 7 there is one in both

### Requirement: Weapons and Skills Build Up Ailments
Weapon hits, skills and the static burst SHALL build up ailments on real enemies by the same table the training range uses. Active ailments SHALL run in every simulation step and end by themselves.

#### Scenario: A baton hit builds up shock
- **GIVEN** an enemy without ailments
- **WHEN** the player hits it with the baton
- **THEN** its shock gauge grows by the value of the weapon

### Requirement: Combo Damage Limit on Bosses
A combo whose damage scales with health SHALL use at most 4 % of a boss's current health, and SHALL deal a boss at most half the damage of the hit that set it off, also when the boss only stands next to the target. Floor bosses, zone bosses and the last boss SHALL count as bosses. Normal enemies and elites SHALL take the full share.

#### Scenario: Weak hits on a cold boss
- **GIVEN** a boss with active cold
- **WHEN** five impact hits of 1 damage each set off a Shatter
- **THEN** the boss loses less than 10 health in total

#### Scenario: A boss next to a shattered enemy
- **GIVEN** an enemy with active cold and a boss within the radius of the burst
- **WHEN** an impact hit sets off the Shatter
- **THEN** the enemy takes the full share of its health and the boss only its limited share

#### Scenario: A cold build against a zone boss
- **GIVEN** the same scripted player with and without cold build-up
- **WHEN** both fight a zone boss of Sector II or III
- **THEN** the fight with cold is at most 20 % faster

### Requirement: Ailment Limits on Bosses
Bosses SHALL take at most 15 % more damage from ailments, SHALL lose at most 30 % of their speed, and SHALL stand still for at most 1 s at a time, then not again for 8 s. Normal enemies and elites SHALL get the full effect. Texts that describe an ailment SHALL name the limit for bosses.

#### Scenario: Shock on a boss
- **GIVEN** a boss and an elite with three stacks of shock each
- **WHEN** both take the same hit
- **THEN** the elite takes 60 % more damage and the boss 15 %

#### Scenario: Cold on a boss
- **GIVEN** a boss and an elite with active cold
- **WHEN** both walk and attack
- **THEN** the elite has half its speed and the boss 70 %

#### Scenario: A boss can not be held in place
- **GIVEN** a boss that has just been staggered
- **WHEN** heavy hits keep landing
- **THEN** it stands still for at most 1 s and is not staggered again for 8 s

#### Scenario: Skill text names the boss limit
- **GIVEN** a skill that builds up shock
- **WHEN** its description is shown
- **THEN** it names the effect on enemies and the smaller one on bosses
