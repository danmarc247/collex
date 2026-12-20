## ADDED Requirements

### Requirement: Deterministic Enemy Level Variance
The system SHALL compute dynamic enemy level variance purely deterministically using session seed, zone ID, floor index, and enemy ID without `Math.random()`, clamping level delta between `-2` and `+2` relative to K-04.

#### Scenario: Enemy level is deterministically rolled with role weighting
- **WHEN** an enemy spawns on a floor with K-04 at level 10
- **THEN** its level is calculated deterministically within `[8, 12]` based on its role and tier weighting

### Requirement: Compact Level Badges and Threat Coloring
The system SHALL render a compact level badge (`LV XX`, `>= 12px` tabular monospace) next to integrity and energy bars for enemies and K-04, colored by relative threat.

#### Scenario: Level badge reflects relative threat against K-04
- **WHEN** an enemy with level 12 spawns against level 10 K-04
- **THEN** its level badge displays `LV 12` in arterial crimson `#FF2442`

### Requirement: Toggleable Anti-Chaos Overlay Nameplates
The system SHALL render 2D HTML/CSS overlay nameplates active by default, toggleable in Settings, enforcing a hard cap of 12 simultaneous nameplates with AABB de-overlap.

#### Scenario: Nameplate culling and de-overlap active during dense skirmishes
- **WHEN** more than 12 enemies are active in the viewport
- **THEN** exactly 12 highest-priority nameplates are rendered without vertical overlap
