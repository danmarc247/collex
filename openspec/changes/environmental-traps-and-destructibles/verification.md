# Verification Traceability: Environmental Traps and Destructibles

Planned test targets:
- Unit suite: `hazards.test.ts` (slag chain reactions, coolant fields, steam intervals, arc beacons)
- Unit suite: `destructibles.test.ts` (cover HP, fragmentation, bullet penetration)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Slag canister detonates on damage and triggers chain reaction | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — detonates on zero HP, applies radial damage and burn buildup, and chains to nearby canisters on the next fixed step |
| Coolant conduit rupture slows player and enemies | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — ruptures upon weapon breach, creates a fixed-duration pool, and reduces movement speed by 40% |
| Steam valve vents periodically on fixed step cadence | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — vents periodically on fixed-step cadence and applies stagger, knockback, and obscuration |
| Crossing arc beacon triggers shock and lightning chain | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — triggers instant shock buildup on beam crossing, chains lightning to nearest adjacent units, and rearms |
| Industrial cover crate absorbs damage and fragments when destroyed | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — absorbs cumulative damage through shatter threshold, clears collision/LoS on destruction, and emits debris/paint/loot events |
| Bullet penetration passes through partially damaged cover | `tests/unit/sim/trapsAndDestructibles.test.ts` | Collex-lmux | Vitest passed 2026-12-22 — carries remaining high-penetration projectile damage through destroyed cover with clamped attenuation |
