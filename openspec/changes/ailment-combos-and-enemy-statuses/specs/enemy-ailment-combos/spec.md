# Capability: Enemy Ailment Combos

## ADDED Requirements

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
The simulation SHALL detect interacting status pairs on enemy entities and trigger deterministic cross-elemental combo detonations: Burn + Shock $\rightarrow$ Overload blast; Poison + Burn $\rightarrow$ Volatile Slag cloud; Cryo + Impact $\rightarrow$ Shatter burst.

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
