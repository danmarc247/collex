# Tasks: Arc-Baton Weapon Family

## 1. Simulation & Weapon Definitions (`src/sim/`)
- [ ] 1.1 Define `baton` weapon family definition table across Tiers 1–6 in `src/sim/items/weapons/baton.ts` with damage, cadence, and Static Debt stats.
- [ ] 1.2 Implement 3-hit combo cadence state machine and step timing in `src/sim/systems/combat.ts` and `src/sim/systems/player.ts`.
- [ ] 1.3 Implement Static Debt buildup accumulation (4 per hit) and threshold trigger at 100 in `src/sim/systems/combat.ts`.
- [ ] 1.4 Implement AoE electrical discharge (`dischargeArcBaton`), 3.5m radius targeting, and 1.3x shock synergy multiplier.
- [ ] 1.5 Implement Tier 4–6 unique variants (`Conduit-Baton`, `Overdrive-Stave`, `Singularity-Rod`) with chain-lightning jump logic.
- [ ] 1.6 Expose baton stats and Static Debt state in `src/sim/summary.ts` and add debug sandbox commands.

## 2. Rendering, View & VFX (`src/game/view/`)
- [ ] 2.1 Implement Arc-Baton 3D model geometry and procedural metallic/polymer material nodes in `src/game/view/actors/weapons/batonMesh.ts`.
- [ ] 2.2 Implement TSL arc-spark particle emitter and electrical arc line shader in `src/game/view/fx/arcBatonFx.ts` for WebGPU and WebGL 2.
- [ ] 2.3 Wire weapon swing animations, impact flashes, and discharge aura lighting into `src/game/view/actors/heroMesh.ts` and `src/game/view/fx/index.ts`.

## 3. Scenario Tests & Verification
- [ ] 3.1 Unit test `tests/unit/sim/baton.test.ts`: Tier 1-3 stats, 3-hit combo cadence timing, Static Debt accumulation, 100 debt AoE discharge, and shock synergy.
- [ ] 3.2 Browser test `tests/browser/batonVfx.browser.test.ts`: Tier 4-6 unique variants, chain-lightning arcs, TSL arc-spark particle rendering, and `?forceWebGL=1` fallback.
- [ ] 3.3 Run `npm run verify`, capture screenshots of Arc-Baton combat and discharge VFX for owner review, and reconcile `verification.md`.
