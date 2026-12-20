# Design: Debug Menu VFX Catalog and Live Triggers

## Architecture & Module Design
- **`src/engine/vfxRegistry.ts`**: Authoritative typed registry. Groups effects into categories (`orbital_glitch`, `ailment_glow`, `combat_fx`, `boss_telegraph`, `locomotion_fx`, `hub_vfx`, `environment_fx`). Each entry exposes `{ id, label, category, mode: 'trigger' | 'toggle', description, reducedMotionSafe }`.
- **`src/game/hud/debug/vfxTab.ts`**: In-game Debug Menu panel rendering category filter chips, search input, active-state indicators, and trigger/toggle controls using Swiss-brutalist styling (`>= 12px` typography, palette contrast).
- **Completeness Guard**: Test suite verifying all 14 orbital glitch transition variants and core subsystem VFX IDs are present in `vfxRegistry.ts`.

## Integration Points
- Invokes preview handlers or effect playback systems directly when triggered or toggled from the Debug Menu tab.
- Operates independently without altering unrelated game state or simulation ticks.
