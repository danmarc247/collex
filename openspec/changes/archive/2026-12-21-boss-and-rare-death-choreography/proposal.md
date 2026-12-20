# Proposal: Boss and Rare Death Choreography

Establish bespoke multi-beat death choreographies for all six Boss archetypes (`1.8–2.4 s`) and four snappy rare enemy death animations (`0.45–0.75 s`), complete with WebGPU/TSL shaders, Bayer dither dissolves leaving permanent floor residue/paint, pure procedural foley sync, reduced-motion accessibility clamps, and full registration in the Debug Menu VFX Catalog (`vfxRegistry.ts`).

## Purpose & Background
Collex's brutalist hard-sci-fi aesthetic (`MOOD.md` / `GAME.md`) requires high-impact kinetic feedback upon defeating major threats. Bosses demand cinematic, multi-beat weight and architectural collapse without breaking gameplay flow, while rare enemies require lightning-fast, snappy terminations (`0.45–0.75 s`) that preserve ARPG tempo. This change implements deterministic, zero-alloc death choreography systems fully compatible with WebGPU/TSL and WebGL 2 fallback (`?forceWebGL=1`).

## Proposed Solution
1. Implement `src/game/view/fx/deathChoreography.ts` providing deterministic, multi-beat death choreography sequencing for 6 Boss archetypes and 4 rare enemy types.
2. Integrate WebGPU/TSL material animation, hit-stop/stagger lock, structural fracture, core overload, loot ejection, and Bayer dither screen-space dissolve leaving permanent floor residue/paint (*Kinetic soup* pillar).
3. Implement `reducedMotion: true` accessibility clamping, pure procedural foley sfx sync (hydraulic vent, metallic groan, capacitor pop), and register all death choreography variants in `src/engine/vfxRegistry.ts` under `boss_death_climax` and `rare_death_burst`.
