# Tasks: Player Ailments and Dynamic Glow

## 1. Ailment System (`src/sim/`)
- [x] 1.1 Define `AilmentId` and `AilmentSlot`, keep the state per world in `src/sim/systems/ailments.ts` and clear it on hub return and respawn.
- [x] 1.2 Add `resistBurnPct`, `resistPoisonPct`, `resistShockPct` to `STAT_KEYS` in `src/sim/items/types.ts` and aggregate in stats calculation.
- [x] 1.3 Implement `src/sim/systems/ailments.ts` (`AILMENT_DEFS`, `applyAilmentBuildup`, `ailmentStep`, `cleanseAilment`, `shedBurnOnDodge`, `ailmentIncomingDamageMult`, `ailmentHealMult`), wire into `src/sim/step.ts`, `src/sim/systems/combat.ts`, `src/sim/systems/player.ts`, and add `SimEvent` variants in `src/sim/events.ts`.
- [x] 1.4 Expose `ailments` in `src/sim/summary.ts` (`snapshot().player.ailments`) and add `apply_ailment` debug command in `src/sim/debugSandbox.ts`.

## 2. Dynamic Player Light & TSL Glow (`src/game/view/` & `src/game/hud/`)
- [x] 2.1 Extend `createHeroMaterial()` in `src/game/view/actors/heroMesh.ts` with TSL `userData` ailment glow nodes (clamped emissive, WebGPU + WebGL 2 compatible).
- [x] 2.2 Implement `src/game/view/actors/playerGlow.ts` owning the persistent non-shadow-casting `k04_player_light` and baseline/ailment waveform blending; wire into `src/game/view/actors/index.ts` and FX events in `src/game/view/fx/index.ts`.
- [x] 2.3 Add gritty industrial ailment buildup/active counter chips to the HUD store and `src/game/hud/hud.css` (WCAG AA, icon + label).

## 3. Scenario Tests & Verification
- [x] 3.1 Unit test `tests/unit/sim/ailments.test.ts`: registry bounds, buildup threshold activation, partial buildup decay, resistance scaling, burn DoT + expiry immunity, shock damage amplification, poison heal reduction, dodge-extinguishes-burn counter, stim-cleanses-poison counter, cyan-paint synergy, and seed determinism.
- [x] 3.2 Browser tests `tests/browser/actors.browser.test.ts` and `tests/browser/ailmentGlowFallback.browser.test.ts`: verify persistent `k04_player_light` (`castShadow === false`), baseline low-HP shift, distinct `burn` / `poison` / `shock` light & TSL `userData` signatures, read-only render sync (no ECS mutation), and clean `?forceWebGL=1` execution.
