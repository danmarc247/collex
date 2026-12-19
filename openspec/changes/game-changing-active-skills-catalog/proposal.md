# Proposal: Game-Changing Active Skills Catalog

## Problem

Combat for Unit K-04 in Sector Zero currently revolves around primary weapon swings, a single dodge roll, and passive stat affixes (`src/sim/systems/combat.ts`, `src/sim/systems/player.ts`). Equipped hardware items lack high-impact active abilities that reshape spatial positioning, exploit floor paint and elemental ailments, counter boss telegraphs, or create build-defining tactical synergies.

## Proposal

Introduce an **Active Skills Catalog (`active-skills-catalog`)** of **16 dramatic, build-defining active skills** granted by equipped Collex hardware modules across 4 tactical archetypes (4 skills per archetype):

1. **Space & Crowd Control**: *Gravity Well Sink*, *Cryo-Bulkhead Stasis Dome*, *Magnetic Scrap Vortex*, *Kinetic Repulsor Slam*.
2. **Elemental & Ailment Overdrive**: *Arc-Chain Singularity*, *Slag Meltdown Nova*, *Corrosive Slurry Trench*, *Thermal Lance Sweep*.
3. **Mobility & Deception**: *Phase-Shift Decoy Detonation*, *Optic Mirror Clone*, *Voltage Tether*, *Blink-Strike Execution*.
4. **Telemetry & Boss-Breakers**: *Telemetry Time-Dilation*, *EMP Blackout Pulse*, *Capacitor Overdrive Surge*, *Orbital Rail-Lock*.

Each skill binds to up to 4 active loadout slots (`Q`, `E`, `R`, `F` mapped to device-independent `Actions`), runs deterministically in fixed `1/60 s` steps (`src/sim/`), interacts explicitly with `PaintGrid` and ailments (`burn`, `poison`, `shock`, `cryo`, `staticDebt`), carries intentional tactical trade-offs, and renders via WebGPU-native `three/tsl` and `Line2NodeMaterial` VFX (`?forceWebGL=1` compatible).

## Out of Scope

- Class-locked skill trees or passive node grids (covered separately in `player-skill-tree`).
- New external npm packages, audio asset packs, or third-party `.glb` models (reuses `koota`, `three/webgpu`, `three/tsl`, `three.quarks`, and procedural `zzfx` synthesis).
- Multiplayer sync or network serialization (`GAME.md` disables multiplayer).

## Rules & Dependencies

- Complies with [AGENTS.md](../../../AGENTS.md): `src/sim/` imports neither `three` nor the DOM, uses fixed `1/60 s` steps with zero `Math.random()` or wall-clock calls, and renderer code uses only `three/webgpu`, `three/tsl`, and `three/addons/*`.
- No new packages or external asset sources required.
