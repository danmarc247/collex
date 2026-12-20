# boss-and-rare-death-animations Specification

## ADDED Requirements

### Requirement: Boss Death Choreography Multi-Beat Sequence
The system SHALL provide deterministic, zero-alloc multi-beat death choreographies (`1.8–2.4 s`) for all six Boss archetypes in `src/game/view/fx/deathChoreography.ts`, following a 4-beat cadence: Hit-Stop & Stagger Lock (`0.0–0.45 s`), Core Overload / Structural Fracture (`0.45–1.25 s`), Collapse / Detonation & Loot Ejection (`1.25–1.85 s`), and Bayer Dither Dissolve leaving permanent floor residue/paint (`1.85–2.4 s`).

#### Scenario: Ochre Sovereign Boss Death Sequence
- **WHEN** the Ochre Sovereign boss health reaches zero
- **THEN** hydraulic knee-lock and ochre oil-pressure rupture execute followed by heavy metallic kneel-collapse and a permanent floor slick.

#### Scenario: Cobalt Leviathan Boss Death Sequence
- **WHEN** the Cobalt Leviathan boss health reaches zero
- **THEN** magnetic containment stutter and ferrofluid spike inward recoil execute followed by molten slag core implosion and an oxidized rust ring.

#### Scenario: Chrome Dreadnought Boss Death Sequence
- **WHEN** the Chrome Dreadnought boss health reaches zero
- **THEN** swept-fin harmonic shatter and prism lens flash execute followed by mirrored hull shards toppling and dissolving via screen-space Bayer dither.

#### Scenario: Ink Colossus Boss Death Sequence
- **WHEN** the Ink Colossus boss health reaches zero
- **THEN** high-voltage arc seizure and crisp monochrome ink-line delamination execute followed by a stark black ink puddle bloom across alabaster hexes.

#### Scenario: Masked Wraith Boss Death Sequence
- **WHEN** the Masked Wraith boss health reaches zero
- **THEN** four-arm asynchronous desync and faceplate split/optical dropout execute followed by rapid scan-band shear fade.

#### Scenario: Pale Sovereign Boss Death Sequence
- **WHEN** the Pale Sovereign boss health reaches zero
- **THEN** total acoustic vacuum drop and suspended monochrome ring collapse execute followed by quiet architectural de-resolution into a clean floor grid.

### Requirement: Snappy Rare Enemy Death Animations
The system SHALL provide four punchy rare enemy death animations (`0.45–0.75 s`) in `src/game/view/fx/deathChoreography.ts`: sheared_scanline_collapse (`0.50 s`), filigree_ink_unravel (`0.60 s`), capacitor_arc_shortout (`0.55 s`), and thermal_slag_meltdown (`0.70 s`), preserving fast ARPG combat tempo.

#### Scenario: Sheared Scanline Collapse Execution
- **WHEN** a rare enemy with sheared_scanline_collapse death type is defeated
- **THEN** horizontal scan-band shear, drop-collapse, and ink splatter render within 0.50 seconds.

#### Scenario: Filigree Ink Unravel Execution
- **WHEN** a rare enemy with filigree_ink_unravel death type is defeated
- **THEN** orbiting calligraphic filigree snaps outward in a single ring burst as the chassis drops within 0.60 seconds.

#### Scenario: Capacitor Arc Shortout Execution
- **WHEN** a rare enemy with capacitor_arc_shortout death type is defeated
- **THEN** cyan electrical arc seizure, double micro-spark pop, and scorch ring execute within 0.55 seconds.

#### Scenario: Thermal Slag Meltdown Execution
- **WHEN** a rare enemy with thermal_slag_meltdown death type is defeated
- **THEN** amber-crimson core flare, rapid slump, and slag puddle stain execute within 0.70 seconds.

### Requirement: Reduced-Motion Accessibility and Foley Sync
The system SHALL clamp jitter, strobe, and camera shake when `reducedMotion: true` while maintaining clear silhouette collapse and Bayer dither dissolve, and synchronize pure procedural foley audio effects.

#### Scenario: Reduced Motion Clamp Enforcement
- **WHEN** death choreography triggers with `reducedMotion: true` enabled
- **THEN** all strobe flashes, rapid jitter, and screen shakes are suppressed while silhouette collapse and dither dissolve proceed cleanly.

#### Scenario: Procedural Foley Audio Synchronization
- **WHEN** death choreography beats advance
- **THEN** corresponding pure procedural foley sound effects (hydraulic vent, metallic groan, capacitor pop) fire synchronously.

### Requirement: Debug Menu VFX Catalog Integration
The system SHALL register all six boss death climaxes and four rare enemy death bursts in `src/engine/vfxRegistry.ts` under categories `boss_death_climax` and `rare_death_burst` for live previewing in the Debug Menu.

#### Scenario: VFX Registry Registration
- **WHEN** inspecting `src/engine/vfxRegistry.ts`
- **THEN** all 6 boss death climaxes and 4 rare enemy death bursts are present with valid trigger metadata and description strings.
