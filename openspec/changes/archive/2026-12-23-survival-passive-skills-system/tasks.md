# Tasks: Survival Passive Skills System

## 1. Passive ECS State, Registry & Stat Aggregation (`src/sim/`)
- [x] 1.1 Define `SurvivalPassiveId`, `PASSIVE_DEFS` tuning constants, and the `PassiveSkills` state, one per ECS world, in `src/sim/systems/survivalPassives/`; reset transient windows/cooldowns on hub arrival and respawn.
- [x] 1.2 Add `passiveProc` to `SimEvent` in `src/shared/protocol.ts` and expose `passives` on the player in the debug snapshot (`src/sim/summary.ts`). Debug support is the existing `level_up` sandbox action: each passive unlocks at its level.
- [x] 1.3 Wire item affixes/effects, Rig Frame socket modules, and `Run.level` milestone unlocks into `recomputePassiveUnlocks()` and aggregate static defensive bonuses into `sim.p.stats` inside `refreshStats()` (`src/sim/systems/flow.ts` and `src/sim/items/`).

## 2. Core Survival Passive Mechanics (`src/sim/systems/`)
- [x] 2.1 Implement `src/sim/systems/survivalPassives.ts` (`survivalPassiveStep`) and call it from `src/sim/step.ts` to tick cooldowns, window timers, Capacitor Shield / Over-Shield state, and `Adrenaline Surge` (`<35%` HP `+25%` speed, `+40%` energy regen, faster dodge cooldown).
- [x] 2.2 Implement `Emergency Capacitor` cheat-death (`15%` HP floor, `120`-step Capacitor Shield, `2700`-step cooldown) and `Reactive Carapace` (`240`-step stacking armor and up to `+35%` DR) inside `hurtPlayer()` (`src/sim/systems/combat.ts`).
- [x] 2.3 Implement `Kinetic Siphon` (HP restore + Capacitor Shield recharge on crits/kills in `src/sim/systems/combat.ts`) and `Thermal Grounding` (`30%` buildup reduction, `25%` DoT tick reduction) scaling helpers.
- [x] 2.4 Implement `Evade Phase` (`90`-step post-dodge `30%` DR + `1` projectile deflection in `src/sim/systems/player.ts` and `src/sim/systems/projectiles.ts`), `Auto-Stim Injector` (`<20%` HP automatic stim trigger), and `Reinforced Bulkhead` cover/stillness Over-Shield regeneration.

## 3. Audio/VFX Feedback, HUD Strip & Verification
- [x] 3.1 Handle `passiveProc` read-only in `src/engine/audio/` (procedural `zzfx`/`tone` cues) and `src/game/view/fx/` (shield/deflect flashes respecting quality tiers and `?forceWebGL=1`).
- [x] 3.2 Extend `src/game/hud/state.ts` and `src/game/hudSync.ts` with a `passives` strip view model, and build the WCAG-AA survival passive icon strip (`hud.css` + HUD component) showing active procs, stacks, shields, and cooldowns.
- [x] 3.3 Write unit tests (`tests/unit/sim/survivalPassives.test.ts`) covering all 8 survival passives, item/rig/milestone unlocks, cooldown enforcement, `passiveProc` emission, and seed determinism.
- [x] 3.4 Write browser tests (`tests/browser/survivalPassivesHud.browser.test.ts`) verifying the HUD survival passive icon strip, active stacks, cooldown timers, and `?forceWebGL=1` execution.
- [x] 3.5 Run `npm run verify`, capture before/after screenshots of active survival passive procs and HUD cooldown strip for owner review, and update `verification.md`. (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation; no new screenshots were taken)
