# Design: Campaign Enemy 12-Affix Progression & Anti-Clumping

## Architecture & Data Flow
- **Pure Simulation Module**: `src/sim/systems/enemyAffixes.ts` exports types, affix pool definitions, affix assignment functions, and spatial validation routines. It imports nothing from `three`, DOM, or global time/Math.
- **Deterministic Selection**: Uses seeded PRNG inputs or index parameters for affix selection to guarantee deterministic outcomes per seed and unit ID.
- **Spatial Separation Algorithm**: Evaluates entity positions in 2D/3D space to enforce minimum distance thresholds (`>= 8.0 m`) between affixed common units and neighborhood density caps (`<= 2` affixed units within `10.0 m`), prioritizing rare units.

## Technical Decisions & Trade-offs
- **Exact Affix Pool**: Exactly 12 hard-sci-fi identifiers to ensure clean string representations and localization keys.
- **Boss Exemption**: Hardcoded check for `isBoss` / boss category returning empty affix arrays immediately.
- **Nameplate Telemetry**: Provides a compact formatted string (e.g. `[Thermal Slag, Arc Capacitor]`) suitable for HUD nameplate consumption without incurring renderer overhead.
