# Proposal: Animated Mesh Lines & Boss Telegraph FX

## Goal
Capture the WebGPU-native animated mesh lines & boss telegraph FX architecture, replacing GLSL-only animated mesh lines with zero raw GLSL and zero per-frame allocations.

## What is Being Built
- Pooled `Line2` + `LineGeometry` + `Line2NodeMaterial` (`src/game/view/fx/meshLines.ts`, `src/game/view/fx/bossTelegraphs.ts`) for WebGPU-native rendering.
- Support for sweeping cleave arcs, concentric halo charge rings, piercing lock-on lances, and jagged ground fissure filaments.
- Clean `resize()` and idempotent `dispose()` methods.

## Out of Scope
- Modifying game simulation or ECS loop (`src/sim`).
- Audio synthesis or soundtrack integration.
