# Tasks: Corrosive Scavenger Rig Specialization (Class 4)

## 1. Simulation & Class Mechanics (`src/sim/`)
- [ ] 1.1 Define `corrosive-scavenger` archetype traits, passives, and stats in `src/sim/traits.ts` and `src/sim/create.ts`.
- [ ] 1.2 Implement chemical and poison cloud generation system in `src/sim/systems/clouds.ts` with radius and buildup application.
- [ ] 1.3 Add paint-splatter movement speed multiplier (`+25%`) and floor hazard immunity checks in movement and hazard systems.
- [ ] 1.4 Wire stimpack potency boost (`+50%` healing, instant chemical cleanse) and `+35%` scrip/salvage bonus into item and loot systems.
- [ ] 1.5 Expose corrosive scavenger stats and cloud state in `src/sim/summary.ts` (`snapshot()`) and debug commands.

## 2. Rendering & HUD (`src/game/`)
- [ ] 2.1 Implement green-acid chemical cloud particle emitter and TSL shader effects in `src/game/view/fx/corrosiveClouds.ts`.
- [ ] 2.2 Wire cloud FX rendering into `src/game/view/` view sync loop supporting WebGPU and WebGL 2 (`?forceWebGL=1`).
- [ ] 2.3 Add Class 4 status indicators and salvage counters to the HTML/CSS HUD store and `src/game/hud/`.

## 3. Scenario Tests & Verification
- [ ] 3.1 Write unit test `tests/unit/sim/corrosiveScavenger.test.ts` covering class stats initialization and passive multipliers.
- [ ] 3.2 Write unit/browser test for chemical cloud buildup, paint speed bonus, hazard immunity, and stim cleanse.
- [ ] 3.3 Run `npm run verify`, capture screenshots of corrosive cloud effects, and reconcile `verification.md`.
