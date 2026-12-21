# Content Isolation Hardening

## ADDED Requirements

### Requirement: Core sim and game files cannot import act-specific systems directly
`.dependency-cruiser.cjs` SHALL forbid `src/sim/{create,step,save,sim}.ts`, `src/sim/systems/flow.ts`, and `src/game/{game,hudSync}.ts` from importing any `src/sim/systems/act[0-9]*` module directly.

#### Scenario: Core architecture check passes with act-system isolation rule enabled
- **WHEN** `npm run architecture:check` runs with `systems/act[0-9]` forbidden from core sim and game files
- **THEN** `depcruise` reports 0 errors and 0 warnings across all modules

### Requirement: Sector transient state and zone-enter hooks delegate through SectorModule
`src/sim/save.ts` and `src/game/game.ts` SHALL delegate sector-specific transient state serialization and zone-enter setup through `SectorModule` hooks rather than hardcoded `sectorId` branches.

#### Scenario: SectorModule transient hooks round-trip state generically on save and load
- **WHEN** a registered `SectorModule` implements `serializeTransientState` and `restoreTransientState`
- **THEN** `toSave()` and `applySave()` persist and restore that state cleanly without hardcoded sector-specific imports in `src/sim/save.ts`
