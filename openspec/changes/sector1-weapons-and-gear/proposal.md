# Proposal: Sector 01 Weapons and Gear Progression

Finish Sector 01 weapon progression, combat feel, and Tier 1–3 gear/affix balance.

## Scope & Non-Goals
- **In Scope**:
  - Implement all 5 Sector 01 weapon classes (`halberd` Sonic Pole-Cannon, `baton` Arc-Baton with Static Debt, `shotgun` Pneumatic Cannon, `rifle` Rail-Rifle with still-crit, `proptool` Rigged Floodlight) with deterministic combo timings, hit arcs, stagger, and paint/ailment synergies.
  - Implement Tier 1–3 armor and lanyard progression (`head`, `chest`, `gloves`, `boots`, `lanyard`) with stat scaling, readable tooltips, and Outpost-04 calibration/scrap/vendor economy balance.
  - Contraband (Tier 3) Sector 01 signature drops and loot-curve pacing guaranteeing at least 3 gear upgrades during a full Sector 01 run.
- **Non-Goals**:
  - Multiplayer, desktop builds, offline shells, or procedural generation.
  - Adding new packages or asset sources (uses existing dependencies and assets).

## AGENTS.md Compliance
- Follows all architectural rules: pure ECS state in `src/sim/`, fixed-step simulation (1/60 s), no `Math.random()` or `Date.now()` in sim, Three.js WebGPU/TSL for renderer.
- Zero new packages.
