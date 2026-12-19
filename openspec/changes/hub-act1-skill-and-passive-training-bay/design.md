# Design

## Context

See proposal.md - Why. The Outpost-04 hub (`projection_sanctuary`) requires a dedicated calibration rig for testing ailments, survival passives, and active skills (`1-2-3-4`).
Adheres to AGENTS.md rules: pure simulation in `src/sim/systems/hubCalibrationBay.ts` (importing neither three nor DOM), rendering via Three.js r187 WebGPURenderer with WebGL 2 fallback (`?forceWebGL=1`), and TSL materials.

## Goals / Non-Goals

**Goals:**
- Implement deterministic ailment accumulation pads (`thermal_coil`, `coolant_leak`, `arc_plate`) with zero death risk.
- Implement survival passive trigger simulator (*Simulate Critical Hit*) and instant active skill / cooldown reset pad.
- Provide clear visual indicators using TSL materials compatible with WebGPU and WebGL 2 fallback.

**Non-Goals:**
- Real combat death mechanics or permanent character progression changes inside the hub.
- Multiplayer synchronization (multiplayer is disabled per GAME.md).

## Decisions

- **Pure Sim Logic in `src/sim/systems/hubCalibrationBay.ts`**: All hazard pad collision detection, ailment buildup rates, and cooldown resets operate strictly within the ECS simulation step (1/60 s) to ensure determinism.
- **TSL Visual Indicators**: Pad glow and status VFX use Three.js TSL nodes matching project rendering guidelines (`three/tsl`).

## Risks / Trade-offs

- [Risk] Pad collision overlap causing jitter → [Mitigation] Use clean bounding box checks in ECS system.
- [Risk] WebGPU node material compatibility on older WebGL 2 fallback → [Mitigation] Test with `?forceWebGL=1`.
