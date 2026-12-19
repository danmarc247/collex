# Proposal: Environmental Traps and Destructibles Across All 5 Installments

## Problem

The game world currently lacks interactive environmental hazards and breakable covers across the five campaign installments. Sectors feature static geometry without explosive slag canisters, live coolant conduits, steam pressure valves, tripwire arc beacons, or industrial cover crates, missing dynamic chain-reaction physics and tactical hazard gameplay.

## Proposal

1. **Environmental Hazards Engine (`environmental-hazards`)**:
   - Implement simulation-driven trap entities in `src/sim/systems/hazards.ts`: explosive slag canisters (chain-reaction radial ignition), live coolant conduits (slow/freeze + slip zones), steam pressure valves (intermittent line-of-sight steam bursts), and tripwire arc beacons (shock buildup + chained lightning arcs).
   - Support deterministic trigger logic across all 5 Installments (Foundry, Gallery, Bleached Space, Collapse Zones) with zero floating-point nondeterminism in `src/sim/`.

2. **Destructible Cover & Physics (`destructible-cover`)**:
   - Implement breakable industrial cover crates in `src/sim/systems/destructibles.ts` with tiered HP, debris dispersal payloads, and bullet/explosion penetration physics.
   - Wire chain-reaction explosion cascades and cover fragmentation events into `SimEvent` and audio/visual fx systems.

## Out of Scope

- Multiplayer synchronization (single-player browser game per GAME.md).
- Third-party physics engines beyond standard fixed-step simulation helpers.

## Rules & Dependencies

- Follows all rules in [AGENTS.md](../../../AGENTS.md): pure simulation logic in `src/sim/`, renderer in `three/webgpu` / `three/tsl`, WebGL 2 fallback.
