## MODIFIED Requirements

### Requirement: Cross-Elemental Combo Detonations
The simulation SHALL detect interacting status pairs on enemy entities and trigger deterministic cross-elemental combo detonations: Burn + Shock $\rightarrow$ Overload blast; Poison + Burn $\rightarrow$ Volatile Slag cloud; Cryo + Impact $\rightarrow$ Shatter burst. Combos SHALL be locked in Sector I until character level 3; from Sector II on they work at every level.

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
- **WHEN** a level 2 character sets off a pair of ailments in Sector I, and then the same pair in Sector II
- **THEN** there is no combo in Sector I and there is one in Sector II; at level 3 there is one in both
