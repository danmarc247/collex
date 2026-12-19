# Tasks: Game-Changing Active Skills Catalog

## 1. Core Active Skills Architecture (`src/sim/`)
- [ ] 1.1 Define `ActiveSkillId`, `ActiveSkillArchetype`, and `ActiveSkillDef` in `src/sim/systems/activeSkillDefs.ts` covering all 16 hard sci-fi skills across the 4 archetypes (`space_cc`, `elemental_overdrive`, `mobility_deception`, `telemetry_breaker`).
- [ ] 1.2 Extend `Item` in `src/sim/items/types.ts` with optional `activeSkill?: ActiveSkillId`, wire deterministic item generation/affix assignment in `src/sim/items/`, and add `bindSkill` command plus `Actions.skillSlot` (`0..3`) and `cast_skill` debug command in `src/sim/actions.ts`.
- [ ] 1.3 Add `ActiveSkills` and `ActiveSkillZone` ECS traits in `src/sim/traits.ts`, attach/reset on player creation and hub respawn, emit `skillCast`/`skillTick`/`skillDetonate`/`skillExpire`/`skillReflect` events in `src/sim/events.ts`, and expose `snapshot().player.activeSkills` in `src/sim/summary.ts`.
- [ ] 1.4 Implement `activeSkillStep` dispatcher, energy/cooldown gating, and `step.ts` integration in `src/sim/systems/activeSkills.ts`.

## 2. Archetype Implementations (`src/sim/systems/`)
- [ ] 2.1 Implement **Space & Crowd Control** skills (*Gravity Well Sink*, *Cryo-Bulkhead Stasis Dome*, *Magnetic Scrap Vortex*, *Kinetic Repulsor Slam*) with `cyan`/`foam`/`white` paint interactions, projectile halt/reflection, and drop absorption into `tape`.
- [ ] 2.2 Implement **Elemental & Ailment Overdrive** skills (*Arc-Chain Singularity*, *Slag Meltdown Nova*, *Corrosive Slurry Trench*, *Thermal Lance Sweep*) with chain-hop selection, `ochre`/`amber` paint conversion, cover piercing, and `staticDebt`/`burn`/`poison`/`shock` synergies.
- [ ] 2.3 Implement **Mobility & Deception** skills (*Phase-Shift Decoy Detonation*, *Optic Mirror Clone*, *Voltage Tether*, *Blink-Strike Execution*) with wall-clamped translocation, combo mirroring, mass-based pull/dash, and kill-reset ailment spreading.
- [ ] 2.4 Implement **Telemetry & Boss-Breakers** skills (*Telemetry Time-Dilation*, *EMP Blackout Pulse*, *Capacitor Overdrive Surge*, *Orbital Rail-Lock*) with `2-of-5` step dilation gating, shield strip/windup cancel, zero-cost overdrive with `staticDebt` backfire, and `void` crater stamping.

## 3. Input, Audio, WebGPU/TSL VFX & HUD (`src/engine/` & `src/game/`)
- [ ] 3.1 Bind `Q`/`E`/`R`/`F` and gamepad skill chords to `Actions.skillSlot` in `src/engine/input.ts`, and map skill `SimEvent` triggers to procedural `zzfx`/`tone` synthesis in `src/engine/audio/`.
- [ ] 3.2 Implement `src/game/view/fx/activeSkillsVfx.ts` using pooled `three/webgpu` meshes, `three/tsl` node shaders (accretion swirl, geodesic cryo Fresnel, molten slag cellular glow, chromatic clone, time-dilation distortion), and `Line2NodeMaterial` telegraphs with zero raw GLSL and zero per-frame allocations.
- [ ] 3.3 Mount `activeSkillsVfx` inside `src/game/view/fx/index.ts`, drive `heroMesh.ts` `userData` overdrive surge and `flicker` EMP dips read-only from ECS state, and ensure `low` quality tier stays within `150` draw calls.
- [ ] 3.4 Sync 4-slot active skill loadout, cooldown fills, energy readiness, and synergy tooltips into `HudState` (`src/game/hud/`) with WCAG-AA HTML/CSS styling.

## 4. Scenario Tests & Verification
- [ ] 4.1 Unit test `tests/unit/sim/activeSkillsCore.test.ts` covering the 16-entry registry bounds, item-granted slot binding, energy/cooldown gating, and seed determinism across 360 steps.
- [ ] 4.2 Unit test `tests/unit/sim/activeSkillsSpaceElemental.test.ts` verifying *Gravity Well Sink*, *Cryo-Bulkhead Stasis Dome*, *Magnetic Scrap Vortex*, *Kinetic Repulsor Slam*, *Arc-Chain Singularity*, *Slag Meltdown Nova*, *Corrosive Slurry Trench*, and *Thermal Lance Sweep* scenarios.
- [ ] 4.3 Unit test `tests/unit/sim/activeSkillsMobilityBreakers.test.ts` verifying *Phase-Shift Decoy Detonation*, *Optic Mirror Clone*, *Voltage Tether*, *Blink-Strike Execution*, *Telemetry Time-Dilation*, *EMP Blackout Pulse*, *Capacitor Overdrive Surge*, and *Orbital Rail-Lock* scenarios.
- [ ] 4.4 Browser test `tests/browser/activeSkillsVfx.browser.test.ts` (`?test=1&forceWebGL=1` and WebGPU parity, zero shader errors, read-only ECS sync, `< 4 ms` step budget), run `npm run verify`, capture review screenshots of signature skill VFX, and reconcile `verification.md`.
