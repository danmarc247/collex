# Tasks: Enemy Ailments and Cross-Elemental Combos

- [x] 1.1 Implement enemy ailment component schemas and registration in `src/sim/`.
- [x] 1.2 Implement fixed-step enemy buildup accumulation and decay logic.
- [x] 1.3 Add unit test for enemy elemental buildup and decay (`ailmentCombos.test.ts`).
- [x] 1.4 Implement threshold activation for burn, poison, shock, and cryo status ailments.
- [x] 1.5 Add unit test for enemy status threshold activation and debuff ticks.
- [x] 1.6 Implement cross-elemental combo detection for Burn + Shock Overload.
- [x] 1.7 Implement cross-elemental combo detection for Poison + Burn Volatile Slag.
- [x] 1.8 Implement cross-elemental combo detection for Cryo + Impact Shatter.
- [x] 1.9 Add unit test for cross-elemental combo detonations and damage scaling.
- [ ] 1.10 Integrate TSL combo visual effects and particle bursts in renderer view.
- [ ] 1.11 Add browser integration test for combo VFX and WebGL fallback (`enemyCombos.browser.test.ts`).
- [ ] 1.12 Run full verification suite (`npm run verify`) and attach evidence.
- [x] 1.13 Build up ailments from weapons and skills in play (`playerAilments.ts`) with tests (`enemyAilmentsInPlay.test.ts`).
- [x] 1.14 Limit ailments and standstill on bosses, measure the fights, and name the limits in the texts (`bossAilmentLimits.test.ts`).
- [x] 1.15 Limit combos that scale with health on bosses, and measure cold builds (`bossAilmentLimits.test.ts`, `coldBossFight.test.ts`).
