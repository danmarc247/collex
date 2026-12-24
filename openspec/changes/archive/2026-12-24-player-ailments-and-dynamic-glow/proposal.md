# Proposal: Player Ailments and Dynamic Glow

## Problem

Unit K-04 currently has a static cyan visor emissive and a fixed cool Fresnel rim (`src/game/view/actors/heroMesh.ts`), with no player-attached dynamic `PointLight` and no structured ailment engine in `src/sim/`. Enemies, hazards, and environmental tiles cannot inflict persistent status ailments (burning, poison, electrical overload) with buildup gauges, resistances, or counterplay, and the player silhouette does not dynamically illuminate dark brutalist corridors or telegraph status conditions in-world.

## Proposal

1. **Deterministic Ailment Engine (`ailment-system`)**:
   - Add per-world ailment state and a fixed-step (`1/60 s`) `ailmentStep` system in `src/sim/` supporting buildup gauges, threshold triggers, stack caps, periodic DoT/debuff ticks, decay timers, post-expiry immunity windows, resistance scaling, and active player counters (dodge-roll shedding burn, stim cleansing poison, floor paint synergies).
   - Ship three core ailments (`burn`, `poison`, `shock`) backed by a data-driven `AILMENT_DEFS` registry designed for zero-rewrite extension (`bleed`, `cryo`, `radiation`).
   - Emit cosmetic `SimEvent` notifications (`ailmentBuildup`, `ailmentApply`, `ailmentTick`, `ailmentExpire`, `ailmentCleanse`) and expose deterministic ailment state in `snapshot()`.

2. **Dynamic Player Light & TSL Glow (`player-dynamic-glow`)**:
   - Attach one persistent, non-shadow-casting `THREE.PointLight` to the player rig (zero runtime light add/remove) that dynamically illuminates nearby geometry and reflects baseline telemetry (idle breath, dodge burst, low-HP pulse, static debt) as well as active ailments.
   - Extend K-04's TSL `MeshPhysicalNodeMaterial` in `src/game/view/actors/heroMesh.ts` with `userData`-driven ailment emissive/Fresnel nodes so burning, poison, and electrical overload visibly transform the hero's glow and light color/waveform on both WebGPU and `?forceWebGL=1` WebGL 2.
   - Add compact, WCAG-AA ailment buildup/active counter chips to the HTML/CSS HUD.

## Out of Scope

- Enemy-side ailment spreading / elemental combo explosions (follow-up change once player ailments are verified).
- New 3D models, audio packs, or third-party npm packages (uses existing `koota`, `three/webgpu`, `three/tsl`, and procedural `zzfx` cues).
- Shadow-casting player point lights (forbidden by the 60 FPS frame budget).

## Rules & Dependencies

- Follows all rules in [AGENTS.md](../../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM; renderer uses only `three/webgpu` and `three/tsl`; boots on `?forceWebGL=1`.
- No new packages or external asset sources required.
