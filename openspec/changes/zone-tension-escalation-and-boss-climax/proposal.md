# Proposal: Within-Zone Tension & Progression Escalation (Floor 1 → Final Floor → Boss Climax + Future Music Loop Hook)

## Why
As the player descends deeper through sector floors (Floor 1 through Final Floor $N$) toward the boss climax, the game atmosphere must dynamically reflect this mounting peril and urgency. Currently, tension levels across floors and combat encounters lack a unified deterministic director, leaving visual and auditory cues static or disconnected from floor depth and boss states.

## What Changes
1. **Deterministic Tension Director (`src/sim/systems/zoneTension.ts`):** A pure simulation system computing normalized `tension` (`0.00` to `1.00`) and discrete `TensionBand` (`recon`, `escalating`, `compressed`, `boss_telegraph`, `boss_climax`, `extraction_relief`) based on floor depth, clearance ratio, stragglers, combat density, and boss state.
2. **Visual Tension Escalation (WebGPU/TSL + `?forceWebGL=1`):** Subtle, tasteful per-floor atmospheric tightening (fog density, shadow contrast, industrial flicker, steam/air-mote agitation) plus a dedicated Boss Climax power-dip, rim accent shift, vignette pulse (`reducedMotion`-safe), and Debug Menu VFX entry `zone_tension_climax` in `vfxRegistry.ts`.
3. **Audible Tension Escalation (Pure Foley/Ambience Today):** Layered procedural ambience and foley (sub-bass drone, hydraulic thuds, rain, vent pressure, metallic creaks) scaling per floor and peaking during boss telegraph/arrival (alarm klaxon, power-down groan, heavy bass swell), fully respecting the zero-music rule.
4. **Future-Ready Music Loop Hook Interface (`src/engine/audio/api.ts`):** Defines `MusicIntensityState` and `MusicLoopDriver` interface enabling zero-overhead, pluggable background music loops when supplied by the owner later.

## Capabilities Touched
- `zone-tension-escalation` (new spec capability)

## Impact & Out of Scope
- **In Scope:** Pure simulation tension state, WebGPU/TSL visual tension parameters, procedural foley/ambience escalation, `MusicIntensityHook` engine API, tests, debug hooks.
- **Out of Scope:** Actual music track assets or third-party music licensing (zero music rule maintained).
