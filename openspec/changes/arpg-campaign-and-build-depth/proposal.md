# Proposal: ARPG Campaign Architecture and Modular Build Depth

## Problem

Collex has core movement, combat, loot, ailments, and sector generation, but lacks the structured multi-act campaign backbone (sequential Directives, Transit Relays, Outpost Return Tether, Checkpoints, dynamic mid-sector events, Sync streaks, and staged Boss Bulkheads) and deep buildcraft systems (socketed Rig Skills with linked Support Modules, frictionless Tactical Mod swapping, Keystone trade-offs, deterministic currency fabrication, kill-charged Utility Canisters, and layered Armor/Evasion/Capacitor Shield combat math).

## Proposal

1. **Campaign Structure (`campaign-structure`)**:
   - Add an `xstate` v5 Act-by-Act Directive state machine spanning Installments I–IV with objective tracking, Directive replay/rollback, Transit Relay fast travel, interruptible Outpost Return Tether, automated Checkpoint respawn, Sutra-driven dynamic mid-sector Field Events, Sync kill-streak XP multipliers, and multi-phase Boss Bulkhead encounters.

2. **Modular Skill & Build Depth (`modular-skill-and-build-depth`)**:
   - Add `4` Active Rig Skill slots supporting up to `4` linked Support Modules each, frictionless out-of-combat Tactical Mod Variant swapping, high-trade-off Keystone Chassis Overrides, deterministic Currency Fabrication (field currencies + Outpost Fabrication Bench), and Sutra-evaluated Hostile Modifier tags.

3. **Charge Canisters & Combat Layers (`charge-flasks-and-combat-layers`)**:
   - Add `3` kill-charged Utility Canisters that refill on kills by hostile tier and at Sector Outposts, a 3-layer defensive pipeline (entropy-based Reactive Evasion, diminishing-returns Ballistic Armor, regenerating Capacitor Shield), two-stage Damage Conversion, and final-type Resistance Penetration isolated from ailment DoTs.

## Out of Scope

- Endless rift, endless tower, or post-campaign infinite sector modes (strictly Campaign Mode pacing across Installments I–IV).
- Multiplayer, leaderboards, trading economies, or external server persistence.
- New npm packages or third-party asset packs (uses installed `koota`, `xstate`, `@yantra-core/sutra`, `yuka`, `inkjs`, `zod`, `zustand`, `three/webgpu`, `three/tsl`).

## Rules & Dependencies

- Adheres to all rules in [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; fixed `1/60 s` deterministic simulation; WebGPU/TSL renderer with `?forceWebGL=1` fallback; zero fantasy terms or external franchise references.
- No new packages or external asset sources required.
