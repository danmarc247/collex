# Proposal: Endless Stacks and Modifiers

## Summary
Add a post-campaign Endless Stacks mode (`stacks`, infinite `depth >= 1`) featuring deterministic depth scaling, sector mutators (High-Voltage Wet, Thermal Overpressure, Double Elite Packs, Redacted Fog), `bestDepth` telemetry, and Tier 6 Unredacted Paradox drop curves.

## Scope
- In-scope: Deterministic depth progression, sector mutator rules, `bestDepth` telemetry in save/meta store, Tier 6 drop curve calculations, OpenSpec specs, design, tasks, and verification.
- Out-of-scope: Multiplayer netcode, procedural level generation beyond the specified sector mutators, and desktop/offline packaging.

## Packages & Sources
- No new packages or asset sources required. Uses existing deterministic PRNG (`pure-rand`) and ECS world.
