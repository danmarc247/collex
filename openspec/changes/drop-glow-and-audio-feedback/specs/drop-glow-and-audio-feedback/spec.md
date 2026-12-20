# Drop Glow, Tiered Drop Audio & Furniture Demolition Foley

## ADDED Requirements

### Requirement: Monotonically escalating drop glow from Common to Artifact
Gear drops on the floor (`src/game/view/fx/drops.ts`, `src/game/view/fx/fx-tuning.ts`) SHALL scale their glow intensity, beam height, beam radius, and ground ring prominence strictly and monotonically from Tier 1 (Common, White) through Tier 6 (Artifact / Paradox), without adding extra draw calls.

#### Scenario: Common white drop has minimal glow and no tall beam
- **WHEN** a Tier 1 (Common, White) gear drop spawns on the floor
- **THEN** `DROP_TIER_VISUALS[1]` renders with minimal glow (`glowGain <= 0.15`, `ringAlpha <= 0.22`) and zero vertical loot beam (`beamHeightScale === 0`)

#### Scenario: Glow and beam scale monotonically through Tier 6 Artifact large beat
- **WHEN** `DROP_TIER_VISUALS` is inspected across tiers 1 through 6
- **THEN** `beamHeightScale`, `glowGain`, and `ringRadiusScale` strictly increase with each tier, and Tier 6 (Artifact) produces the largest beam (`beamHeightScale >= 2.0`), chromatic split, and an expanding touchdown shockwave ring

### Requirement: Increasingly clear gear drop sounds and non-intrusive secondary drop cues
`src/engine/audio/sounds.ts` SHALL provide strictly escalating clarity and gain across `drop_t1` through `drop_t6`, and tiny, non-intrusive distinct drop cues for all non-gear item classes (`scrip`, `tape`, `stim`, `redaction`, and crafting/augmentation drops).

#### Scenario: Gear drop audio escalates strictly in gain and clarity from Common to Artifact
- **WHEN** `drop_t1` through `drop_t6` definitions in `src/engine/audio/sounds.ts` are inspected
- **THEN** `gain` increases monotonically from `drop_t1` (`<= 0.24`) to `drop_t6` (`>= 0.90`), and `drop_t6` carries a multi-layer sub-bass + high-clarity tail with `maxPerFrame === 1`

#### Scenario: Money and crafting drops play tiny non-intrusive cues
- **WHEN** `drop_scrip`, `drop_tape`, `drop_stim`, `drop_redaction`, and `drop_augment` definitions are inspected and routed from `drop` events
- **THEN** each has a distinct sound definition with low non-intrusive gain (`<= 0.20`), `maxPerFrame <= 2`, and strictly lower gain than `drop_t2`

### Requirement: Material-matched furniture demolition sounds
Demolishing interior furniture or destructible cover SHALL trigger material-matched foley (`furniture_break_wood`, `furniture_break_metal`, `furniture_break_electronic`, `furniture_break_glass`, `furniture_break_concrete`) with pitch variation and polyphony capping.

#### Scenario: Every destructible material resolves to a distinct demolition sound cue
- **WHEN** a furniture or cover destruction event fires with material `wood`, `metal`, `electronic`, `glass`, or `concrete`
- **THEN** the audio event router resolves the corresponding `furniture_break_<material>` cue with `pitchVar > 0` and `maxPerFrame <= 3`
