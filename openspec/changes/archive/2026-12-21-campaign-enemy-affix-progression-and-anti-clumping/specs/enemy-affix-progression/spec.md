## ADDED Requirements

### Requirement: Enemy Affix Pool Definition
The simulation SHALL define exactly 12 distinct hard-sci-fi enemy affixes in `ENEMY_AFFIX_POOL` with zero duplicates per enemy.

#### Scenario: Verify affix pool entries
- **WHEN** `ENEMY_AFFIX_POOL` is inspected
- **THEN** it contains exactly 12 unique hard-sci-fi affix identifiers including thermal_slag, coolant_leak, arc_capacitor, overclocked_servos, reactive_plating, shield_projector, kinetic_suppressor, split_volley, signal_jammer, vampiric_siphon, phase_flicker, and volatile_core

### Requirement: Campaign Boss Affix Exemption
Campaign Zone Bosses and Finale Bosses SHALL NEVER receive random affixes and MUST receive zero affixes unconditionally in Campaign mode.

#### Scenario: Boss unit affix assignment
- **WHEN** an enemy unit flagged as a campaign boss is evaluated for affixes at any unit level
- **THEN** the assigned affix list is empty

### Requirement: Rare Enemy Affix Schedule
Rare enemy units SHALL receive affixes gated by unit level: Lv 1-9 gets 0, Lv 10-19 gets exactly 1, Lv 20-29 gets 1 or 2 distinct affixes, and Lv 30+ gets 2 or 3 distinct affixes.

#### Scenario: Rare unit affix distribution across level brackets
- **WHEN** rare enemy units of levels 5, 15, 25, and 35 are evaluated
- **THEN** level 5 gets 0 affixes, level 15 gets 1 affix, level 25 gets 1 or 2 distinct affixes, and level 35 gets 2 or 3 distinct affixes with zero duplicates

### Requirement: Common Enemy Affix Schedule
Common non-rare enemy units SHALL receive affixes gated by level with low to infrequent probabilities and strict maximum counts.

#### Scenario: Common unit affix probabilities and counts
- **WHEN** common enemy units of levels 1, 8, 20, and 35 are evaluated
- **THEN** level 1 gets 0 affixes, level 8 gets 0 or 1 affix (4-9% chance), level 20 gets at most 1 affix (10-14% chance), and level 35 gets at most 2 distinct affixes (~14% for 1, ~2.5% for 2)

### Requirement: Spatial Anti-Clumping Guard
The system SHALL enforce deterministic spatial separation of at least 8.0 meters between affixed common units and at most 2 affixed units within any 10.0 meter neighborhood, prioritizing rare units.

#### Scenario: Spatial anti-clumping enforcement
- **WHEN** multiple affixed enemy units are positioned close together in a campaign encounter
- **THEN** common affixed units maintain >= 8.0 meters separation and neighborhood density does not exceed 2 affixed units within 10.0 meters, giving priority to rare units

### Requirement: Pure Simulation and Nameplate Telemetry
Enemy affix logic SHALL reside purely in `src/sim/systems/enemyAffixes.ts` with zero dependencies on randomness, time, Three.js, or DOM, and SHALL expose compact telemetry for nameplates.

#### Scenario: Nameplate telemetry string generation
- **WHEN** an enemy unit with assigned affixes requests nameplate telemetry
- **THEN** a compact string representation of the active affixes is returned without accessing DOM or renderer APIs
