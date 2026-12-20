## ADDED Requirements

### Requirement: Deterministic Enemy Level Variance
The system SHALL deterministically roll non-boss enemy spawn levels in `[-2, +2]` from `(seed, zoneId, floorIndex, enemyId)` clamped `>= 1`, spawn bosses strictly at `playerLevelAtSpawn + 3` (`BOSS_LEVEL_DELTA = 3`), and freeze `spawnLevel` at spawn (`frozenAtSpawn: true`) across mid-zone player level-ups.

#### Scenario: Enemy level is deterministically rolled with role weighting
- **WHEN** a non-boss enemy spawns on a floor with K-04 at level 10
- **THEN** its level is calculated deterministically within `[8, 12]` and marked `frozenAtSpawn: true`

#### Scenario: Zone Boss spawns strictly at playerLevelAtSpawn + 3
- **WHEN** a boss enemy (`role: 'boss'`) spawns with K-04 at level 10
- **THEN** its frozen spawn level is strictly `13` (`delta: +3`)

### Requirement: Live Level-Delta Combat and XP Modifiers
The system SHALL compute live modifiers from `delta = enemySpawnLevel - playerCurrentLevel`: `damageTakenMult` (`1.20` at `<=-3`, `1.14`, `1.07`, `1.00`, `0.93`, `0.86`, `0.80` at `+3`, `0.72` at `>=+4`) and `xpMult` (`0.35` at `<=-4`, `0.55`, `0.72`, `0.86`, `1.00`, `1.14`, `1.28`, `1.45` at `+3`, `1.55` at `>=+4`).

#### Scenario: Boss at spawn (+3) applies -20% damage taken and +45% XP payout
- **WHEN** K-04 engages a freshly spawned level-13 boss at level 10 (`delta = +3`)
- **THEN** `damageTakenMult` is `0.80`, `xpMult` is `1.45`, and threat band is `'danger'` (`#FF2442`)

#### Scenario: Mid-zone player level-up shifts delta by -1 against frozen enemies
- **WHEN** K-04 levels up from 10 to 11 while fighting a frozen level-13 boss
- **THEN** the boss remains level 13, shifting `delta` to `+2`, raising `damageTakenMult` to `0.86`, and lowering `xpMult` to `1.28`

### Requirement: Compact Level Badges and Threat Coloring
The system SHALL render a compact level badge (`LV XX`, `>= 12px` tabular monospace) next to integrity and energy bars for enemies and K-04, colored by live relative threat where `delta >= 2` (including `+3` bosses) uses arterial crimson `#FF2442`.

#### Scenario: Level badge reflects relative threat against K-04
- **WHEN** an enemy with level 12 or a boss with level 13 spawns against level 10 K-04
- **THEN** its level badge displays `LV 12` or `LV 13` in arterial crimson `#FF2442`

### Requirement: Toggleable Anti-Chaos Overlay Nameplates
The system SHALL render 2D HTML/CSS overlay nameplates active by default, toggleable in Settings, enforcing a hard cap of 12 simultaneous nameplates with AABB de-overlap.

#### Scenario: Nameplate culling and de-overlap active during dense skirmishes
- **WHEN** more than 12 enemies are active in the viewport
- **THEN** exactly 12 highest-priority nameplates are rendered without vertical overlap
