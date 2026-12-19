# Capability: Sector 01 Arsenal and Gear Progression

## ADDED Requirements

### Requirement: Five Sector 01 Weapon Classes and Combat Mechanics
The simulation SHALL define five deterministic weapon classes in `src/sim/items/weapons.ts`: `halberd` (Sonic Pole-Cannon with wide sweep and sonic stagger), `baton` (Arc-Baton accumulating Static Debt for discharge), `shotgun` (Pneumatic Cannon with point-blank spread stagger), `rifle` (Rail-Rifle rewarding stationary stillness with precision crit), and `proptool` (Rigged Floodlight blinding/painting targets). Each weapon defines combo frames, hit arcs, energy cost, and ailment buildup.

#### Scenario: Halberd executes wide sweep with deterministic stagger
- **GIVEN** a simulation at seed `7` with player equipped with `halberd`
- **WHEN** the player triggers `attack` and `step()` runs through combo window
- **THEN** `snapshot().player.activeWeapon` hits enemies in a 120-degree forward arc
- **AND** struck enemies take deterministic physical/sonic damage and incur stagger frames

#### Scenario: Arc-Baton accumulates Static Debt and discharges shock
- **GIVEN** player equipped with `baton`
- **WHEN** the player lands 3 consecutive light attacks (`Static Debt` stacks: 3)
- **WHEN** a heavy attack is triggered
- **THEN** accumulated shock buildup is discharged, triggering shock ailment on the target if threshold is met

#### Scenario: Rail-Rifle rewards still-crit when stationary
- **GIVEN** player stationary for >= 30 steps with equipped `rifle`
- **WHEN** a shot is fired
- **THEN** damage and crit multiplier receive a `+50%` stationary bonus

### Requirement: Tier 1-3 Armor and Lanyard Progression
The simulation and inventory SHALL support Tier 1 (Scrap-Grade), Tier 2 (Outpost-Grade), and Tier 3 (Contraband-Grade) gear across 5 slots (`head`, `chest`, `gloves`, `boots`, `lanyard`), providing defensive resists, stat bonuses, and Outpost-04 calibration currency scaling.

#### Scenario: Equipping Tier 2 Chest increases physical armor and poison resistance
- **GIVEN** player in inventory screen
- **WHEN** Tier 2 `chest` ("Outpost Rig") is equipped
- **THEN** `snapshot().player.stats.armor` increases by `15` and `poison` resistance increases by `25%`

#### Scenario: Lanyard affix modifies active perk or cooldown
- **GIVEN** player equips a Tier 2 `lanyard` with affix `Overclock Circuit`
- **WHEN** `stim` or active skill is used
- **THEN** cooldown is reduced by `15%` deterministically

### Requirement: Contraband Drops and Loot-Curve Pacing
Sector 01 encounters and elite mini-bosses SHALL guarantee Tier 3 Contraband drops on deterministic seed schedules, ensuring a standard full Sector 01 run yields at least 3 gear slot upgrades.

#### Scenario: Elite Sector 01 encounter drops guaranteed Tier 3 Contraband item
- **GIVEN** player defeats Sector 01 elite guard at deterministic seed `7`
- **WHEN** loot drop event resolves
- **THEN** `snapshot()` inventory/rewards contains a Tier 3 Contraband gear piece or weapon component
