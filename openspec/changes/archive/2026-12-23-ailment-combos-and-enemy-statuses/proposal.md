# Proposal: Enemy Ailments and Cross-Elemental Combos

## Why
Combat encounters currently lack tactical depth regarding enemy status conditions and status-based cross-elemental combo detonations. Enemies are immune to tactical status buildups (`burn`, `poison`, `shock`, `cryo`), and elemental interactions do not produce emergent battlefield reactions like Overload blasts, Volatile Slag clouds, or Shatter bursts.

## What Changes
1. **Enemy Ailment Simulation (`enemy-ailments`)**:
   - Extend `src/sim/` ECS ailment logic to cover enemy entities, tracking individual element buildup gauges, resistance thresholds, decay rates, and active debuffs (`burn`, `poison`, `shock`, `cryo`).
   - Ensure fixed-step deterministic simulation (`1/60 s`) without wall-clock or random dependencies.
2. **Cross-Elemental Combo Detonations (`elemental-combos`)**:
   - Implement deterministic combo detection when specific active status pairs interact on an enemy:
     - **Burn + Shock** $\rightarrow$ **Overload** (Instant AoE electrical blast to nearby targets).
     - **Poison + Burn** $\rightarrow$ **Volatile Slag** (Persistent corrosive/fiery damage-over-time cloud).
     - **Cryo + Impact** $\rightarrow$ **Shatter** (Burst damage scaling with remaining enemy health/armor).
3. **TSL Combo VFX & Feedback**:
   - Wire visual indicators and TSL procedural shaders for status glows and combo detonation bursts, fully compatible with WebGPU and `?forceWebGL=1`.

## Out of Scope
- Multiplayer synchronization or server-authoritative netcode.
- Non-OpenSpec asset sourcing or new 3D models.

## Rules & Dependencies
- Strict adherence to `AGENTS.md` and `GAME.md` guidelines.
