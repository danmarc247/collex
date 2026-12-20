# Proposal

## Why

Players need meaningful tactical and mechanical progression across campaign stages without locking gear choices. Introducing Three Reconfigurable Chassis Profiles (`Vanguard Breacher`, `Arc Technician`, `Optic Marksman`) establishes a 3-stage divergence curve (minimal early game flavor, tangible mid-game tactical identity, and build-defining endgame keystone engines) while keeping 100% of equipment universally equippable.

## What Changes

- **Chassis Profiles System**: Adds a pure-sim persistence module (`src/sim/systems/chassisProfiles.ts`) tracking the active profile ID (`SaveData.chassisProfileId`).
- **Outpost Calibration Bench Integration**: Allows reconfiguring profile anytime in outposts at Dr. Maren Solis's Calibration Bench (free at Lv 1–5; modest Scrip/Alloy fee at Lv 6+; preserves all gear, level, and campaign progress).
- **Three Reconfigurable Archetypes**:
  - `Vanguard Breacher`: Stagger buildup and melee poise, evolving into impact momentum and seismic overdrive detonations.
  - `Arc Technician`: Ailment buildup and energy regen, evolving into conductive relay arcs and harmonic overload signal cascades.
  - `Optic Marksman`: Base crit chance and telemetry detection radius, evolving into telemetry lock precision scaling and zero-latency aperture overclock execution.
- **Strict Universality**: 100% of weapons, armor, lanyards, Optic Lenses, and Cue Cores remain universally equippable across all profiles.

## Capabilities

### New Capabilities
- `chassis-profiles`: Defines the reconfigurable chassis profiles system, 3-stage divergence curves, stats bonuses, combat keystones, and outpost calibration bench reconfigurations.

### Modified Capabilities
- None

## Impact

- `src/sim/`: New pure-sim module for chassis profiles stat modifiers and keystone combat triggers.
- `src/engine/` & `src/game/`: Outpost interaction UI for Dr. Maren Solis's Calibration Bench and HUD profile status indicators.
- `SaveData`: Adds `chassisProfileId` property.
