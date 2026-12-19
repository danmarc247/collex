# Tasks: Survival Passive Skills System

## 1. Passive ECS State, Registry & Stat Aggregation (`src/sim/`)
- [ ] 1.1 Define `SurvivalPassiveId`, `PASSIVE_DEFS` tuning constants, and the `PassiveSkills` ECS trait in `src/sim/traits.ts`; attach it to K-04 in `src/sim/systems/flow.ts` (`ensurePlayer`) and reset transient windows/cooldowns on hub arrival and respawn.
- [ ] 1.2 Add `passiveProc` to `SimEvent` in `src/sim/events.ts`, expose `passives` in `summarize()` (`src/sim/summary.ts` and `src/sim/sim.ts`), and add deterministic debug command support in `src/sim/actions.ts` and `src/sim/debugSandbox.ts`.
- [ ] 1.3 Wire item affixes/effects, Rig Frame socket modules, and `Run.level` milestone unlocks into `recomputePassiveUnlocks()` and aggregate static defensive bonuses into `sim.p.stats` inside `refreshStats()` (`src/sim/systems/flow.ts` and `src/sim/items/`).

## 2. Core Survival Passive Mechanics (`src/sim/systems/`)
- [ ] 2.1 Implement `src/sim/systems/survivalPassives.ts` (`survivalPassiveStep`) and call it from `src/sim/step.ts` to tick cooldowns, window timers, Capacitor Shield / Over-Shield state, and `Adrenaline Surge` (`<35%` HP `+25%` speed, `+40%` energy regen, faster dodge cooldown).
- [ ] 2.2 Implement `Emergency Capacitor` cheat-death (`15%` HP floor, `120`-step Capacitor Shield, `2700`-step cooldown) and `Reactive Carapace` (`240`-step stacking armor and up to `+35%` DR) inside `hurtPlayer()` (`src/sim/systems/combat.ts`).
- [ ] 2.3 Implement `Kinetic Siphon` (HP restore + Capacitor Shield recharge on crits/kills in `src/sim/systems/combat.ts`) and `Thermal Grounding` (`30%` buildup reduction, `25%` DoT tick reduction) scaling helpers.
- [ ] 2.4 Implement `Evade Phase` (`90`-step post-dodge `30%` DR + `1` projectile deflection in `src/sim/systems/player.ts` and `src/sim/systems/projectiles.ts`), `Auto-Stim Injector` (`<20%` HP automatic stim trigger), and `Reinforced Bulkhead` cover/stillness Over-Shield regeneration.

## 3. Audio/VFX Feedback, HUD Strip & Verification
- [ ] 3.1 Handle `passiveProc` read-only in `src/engine/audio/` (procedural `zzfx`/`tone` cues) and `src/game/view/fx/` (shield/deflect flashes respecting quality tiers and `?forceWebGL=1`).
- [ ] 3.2 Extend `src/game/hud/state.ts` and `src/game/hudSync.ts` with a `passives` strip view model, and build the WCAG-AA survival passive icon strip (`hud.css` + HUD component) showing active procs, stacks, shields, and cooldowns.
- [ ] 3.3 Write unit tests (`tests/unit/sim/survivalPassives.test.ts`) covering all 8 survival passives, item/rig/milestone unlocks, cooldown enforcement, `passiveProc` emission, and seed determinism.
- [ ] 3.4 Write browser tests (`tests/browser/survivalPassivesHud.browser.test.ts`) verifying the HUD survival passive icon strip, active stacks, cooldown timers, and `?forceWebGL=1` execution.
- [ ] 3.5 Run `npm run verify`, capture before/after screenshots of active survival passive procs and HUD cooldown strip for owner review, and update `verification.md`.
