# Capability: Modular Skill and Build Depth

## ADDED Requirements

### Requirement: Active Rig Skills and Linked Support Modules
Unit K-04 SHALL equip up to `4` Active Rig Skills in socketed chassis slots, each supporting up to `4` directly linked Support Modules that modify damage multipliers, projectile count, area radius, ailment chance, or energy cost. Linking duplicate Support Module IDs to the same skill SHALL apply only the highest tier.

#### Scenario: Linked Support Modules modify Active Rig Skill damage, cost, and projectile count
- **GIVEN** Active Rig Skill `'arc_lance'` (`baseDamage: 40`, `projectiles: 1`, `energyCost: 12`) in slot `0`
- **WHEN** Support Modules `'multi_splitter'` (`+2` projectiles, `0.85x` damage, `1.3x` cost) and `'overvolt_coil'` (`1.25x` damage, `1.2x` cost) are linked to slot `0`
- **THEN** `snapshot().build.rigSlots[0].effectiveProjectiles` equals `3`
- **AND** `snapshot().build.rigSlots[0].effectiveDamage` equals `Math.round(40 * 0.85 * 1.25)`
- **AND** `snapshot().build.rigSlots[0].effectiveEnergyCost` equals `Math.round(12 * 1.3 * 1.2)`

#### Scenario: Duplicate Support Modules on one Rig Skill apply only the highest tier
- **GIVEN** Active Rig Skill `'rebar_sweep'` in slot `0`
- **WHEN** `'overvolt_coil'` tier `1` (`1.15x`) and `'overvolt_coil'` tier `3` (`1.35x`) are both linked to slot `0`
- **THEN** only tier `3` applies and `snapshot().build.rigSlots[0].damageMultiplier` equals `1.35`

### Requirement: Frictionless Out-of-Combat Module Swapping
Players SHALL swap Active Rig Skills, Linked Support Modules, and per-skill Tactical Mod Variants freely at zero currency cost whenever `combatCooldownSteps === 0` and the target slot is not on cooldown. Swap requests during active combat or cooldown SHALL be rejected without mutating loadout state.

#### Scenario: Out-of-combat Tactical Mod Variant swap changes skill damage type immediately
- **GIVEN** `snapshot().player.combatCooldownSteps` is `0` and slot `0` holds `'rebar_sweep'` with `'kinetic'` variant
- **WHEN** `setSkillVariant(sim, 0, 'thermal_slag')` is invoked and `step()` runs once
- **THEN** `snapshot().build.rigSlots[0].variantId` equals `'thermal_slag'`
- **AND** `snapshot().build.rigSlots[0].primaryDamageType` equals `'thermal'`

#### Scenario: In-combat skill module swap is rejected safely
- **GIVEN** `snapshot().player.combatCooldownSteps` is `120` (active combat)
- **WHEN** `setSkillVariant(sim, 0, 'thermal_slag')` is invoked
- **THEN** the call returns `{ ok: false, reason: 'in_combat' }`
- **AND** `snapshot().build.rigSlots[0].variantId` remains unchanged

### Requirement: Keystone Chassis Overrides
The passive grid SHALL include Keystone Overrides imposing structural build trade-offs: `thermal_overdrive` converts `50%` kinetic and arc damage to thermal while blocking non-thermal damage; `capacitor_lattice` doubles Capacitor Shield and caps HP at `1`; `kinetic_lock` converts Reactive Evasion rating `1:1` into Ballistic Armor and forces `0%` evade chance.

#### Scenario: Thermal Overdrive converts damage to thermal and zeroes non-thermal output
- **GIVEN** Unit K-04 allocates Keystone `'thermal_overdrive'` and deals a `100` kinetic base hit
- **WHEN** hit damage resolves via `computeHitDamage()`
- **THEN** `thermal` damage equals `50`
- **AND** `kinetic` and `arc` output damages equal `0`

#### Scenario: Kinetic Lock converts Reactive Evasion into Ballistic Armor and disables evading
- **GIVEN** Unit K-04 has `300` Ballistic Armor and `400` Reactive Evasion rating
- **WHEN** Keystone `'kinetic_lock'` is allocated and stats recompute
- **THEN** `snapshot().player.stats.ballisticArmor` equals `700`
- **AND** `snapshot().player.stats.evadeChancePct` equals `0`

### Requirement: Deterministic Currency Fabrication
Fabrication currencies (`calibrator`, `reindexer`, `overclock_core`) SHALL transform item rarity and affixes deterministically via the seeded PRNG stream, and the Outpost Fabrication Bench SHALL apply a chosen explicit affix to an item with an open slot at a fixed currency cost.

#### Scenario: Calibrator upgrades common gear and Fabrication Bench adds deterministic affix
- **GIVEN** a `common` chassis item with `0` affixes and player currency `{ calibrator: 2, reindexer: 1 }`
- **WHEN** `applyFabricationCurrency(sim, itemId, 'calibrator')` and `applyBenchCraft(sim, itemId, 'bench_thermal_resist_15')` run
- **THEN** the item rarity becomes `'tuned'` with `1` rolled affix plus the bench affix `resistThermalPct: 15`
- **AND** `snapshot().player.currencies.calibrator` decreases by the exact recipe cost

#### Scenario: Identical seed and currency sequence produce identical fabricated affixes
- **GIVEN** two simulations initialized at seed `42` with identical base items and currencies
- **WHEN** both execute `calibrator` followed by `reindexer` on the item
- **THEN** both items have identical affix IDs and rolled values in `snapshot()`

### Requirement: Hostile Modifier Ruleset
Elite and rare hostiles SHALL roll deterministic modifier tags (`armored_plating`, `arc_charged`, `thermal_leach`, `phase_shielded`, `haste_servo`) evaluated by `@yantra-core/sutra` rules. Each modifier SHALL adjust hostile defenses, damage conversion, or speed while scaling loot rarity and canister charge yield.

#### Scenario: Rare hostile rolls deterministic modifier tags that alter combat stats and loot
- **GIVEN** a deterministic sector spawn at seed `7` producing a `rare` hostile unit
- **WHEN** the unit initializes through the Sutra modifier ruleset
- **THEN** the unit carries `2` to `3` distinct modifier tags in `snapshot().enemies`
- **AND** its effective stats reflect the rolled tags (e.g., `armored_plating` increases Ballistic Armor)
- **AND** defeating it yields `rare`-tier canister charges (`6`) and elevated drop rarity
