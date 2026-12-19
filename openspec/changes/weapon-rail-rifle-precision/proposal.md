# Proposal: Rail-Rifle Precision Weapon Family (Tiers 1–6)

Introduce the `rifle` (**Rail-Rifle**) weapon family across Tiers 1–6, featuring high-velocity piercing rails, a standing-still crit ramp (`stillCritPct`), long-range telegraph interruption, Tier 4–6 unique variants, and dynamic rail-tracer VFX.

## Out of Scope
- Multiplayer networking synchronization for rail tracers (handled entirely within local client simulation and render sync).
- Non-rifle weapon families (shotguns, launchers, melee).

## Packages and Asset Sources
- No new external npm packages required (uses existing Three.js TSL materials, Koota ECS, and Zod).
- Uses procedural particle and tracer emitters via TSL materials.

## Rule Breakers
- None. Fully adheres to AGENTS.md determinism, ECS architecture, and strict TypeScript/TSL requirements.
