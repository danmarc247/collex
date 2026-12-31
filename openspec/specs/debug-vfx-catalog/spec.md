# debug-vfx-catalog Specification

## Purpose

Keep one registry of every visual effect in the game, and let the Debug menu list, filter and play each entry.

## Requirements

### Requirement: Authoritative VFX Registry Definitions
The system SHALL provide a single typed registry in `src/engine/vfxRegistry.ts` containing all visual effects grouped by category (`orbital_glitch`, `ailment_glow`, `combat_fx`, `boss_telegraph`, `locomotion_fx`, `hub_vfx`, `environment_fx`), exposing `{ id, label, category, mode, description, reducedMotionSafe }` for each entry. An effect that is a fixed part of a place SHALL also name that place in `seenAt`. The registry SHALL list only effects the game has.

#### Scenario: Registry Structure Loaded
- **WHEN** the VFX registry module is imported
- **THEN** all registered visual effect definitions are accessible with valid categories and metadata properties.

#### Scenario: Mode Classification
- **WHEN** inspecting registry entries
- **THEN** each entry correctly specifies either 'trigger' or 'toggle' as its interaction mode.

### Requirement: Orbital Glitch Variant Registration
The system SHALL register all 14 CW and CCW orbital glitch transition variants (`spiral_iris_cw` through `bleach_whirl_ccw`) within the `orbital_glitch` category of the authoritative registry.

#### Scenario: Orbital Glitch Presence
- **WHEN** querying the registry for orbital glitch variants
- **THEN** all 14 transition variants are present and configured with correct rotation direction and effect profiles.

### Requirement: Ailment and Combat Effect Registration
The system SHALL register player ailment glows (`burn`, `poison`, `shock`, `low_hp`), quarks hit/crit bursts, and dodge afterimages within their respective categories in the registry.

#### Scenario: Ailment Glow Inspection
- **WHEN** inspecting ailment glow entries
- **THEN** burn, poison, shock, and low_hp are present with toggle mode for live previewing.

#### Scenario: Combat Burst Trigger
- **WHEN** triggering a combat burst effect from the Debug Menu
- **THEN** hit and crit burst particle systems execute a preview playback.

### Requirement: Boss Telegraph and Environment Effect Registration
The system SHALL register the four boss warnings (slam ring, cone sweep, piercing lance, ground fissure) and the hub hologram, steam and rain micro-FX within the registry.

#### Scenario: Boss Telegraph Presence
- **WHEN** querying boss telegraph entries
- **THEN** slam ring, cone sweep, piercing lance and ground fissure are registered.

#### Scenario: Environment Micro FX Presence
- **WHEN** querying hub and environment categories
- **THEN** the hub hologram, steam and rain micro-FX are registered and each names the place where it is seen.

### Requirement: Debug Menu VFX Tab and Filtering Controls
The system SHALL render every registry entry inside the in-game Debug Menu (`0` / `F9` after reveal) in `src/game/hud/debug/vfxTab.ts` with category filter chips, search box, live trigger/toggle buttons (the place instead of a button for an entry with `seenAt`), and `>= 12px` Swiss-brutalist typography.

#### Scenario: Category Filtering and Search
- **WHEN** interacting with filter chips or typing in the search box in the VFX tab
- **THEN** the displayed list of visual effects updates instantly to match the query.

#### Scenario: Live Trigger and Toggle Execution
- **WHEN** clicking a trigger or toggle button on a VFX entry in the Debug Menu
- **THEN** the corresponding effect previews immediately on screen without mutating unrelated game state.

### Requirement: Permanent Completeness Guard
The system SHALL include a unit test verifying that every VFX ID in `ORBITAL_GLITCH_VARIANTS` and core VFX subsystems is present in `vfxRegistry.ts`.

#### Scenario: Completeness Verification Test
- **WHEN** running the VFX registry completeness unit test suite
- **THEN** test execution asserts zero missing VFX IDs between code systems and the registry.
