# Verification for photosensitive-safety

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Setting on | `tests/unit/game/screenFeedback.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 781e7313 — reduced motion: no shake and no freeze, the flash stays · reduced motion keeps the explosion flash at 0.18 without shake or hit-stop |
| Reduce flashing on | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Test mode | Planned check in `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Pending |
| Every flicker kind | `tests/unit/engine/flicker.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at ed87d726 — steady never completes four flashes in a rolling second · buzz never completes four flashes in a rolling second · dying never completes four flashes in a rolling second · strobe never completes four flashes in a rolling second · pulse never completes four flashes in a rolling second |
| Still deterministic | `tests/unit/engine/flicker.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 7a54b7d4 — ballast cues coincide with deterministic dark-to-lit transitions |
| Hit every step | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Hit every step: 120 hits in 2 seconds start at most 6 flashes, 3 in any second |
| Hit and explosion | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Setting on in the outpost | `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Zone transition | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Applies at once | `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Applies at once: the next update follows the setting, both ways |
| First start | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Second start | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
