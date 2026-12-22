# Verification for photosensitive-safety

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Setting on | `tests/unit/game/screenFeedback.test.ts` | Collex-lmux | Pending — Verify the reduced-motion explosion flash is exactly 0.18. Related check at 80c6db36 — reduced motion: no shake and no freeze, the flash stays |
| Reduce flashing on | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Test mode | Planned check in `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Pending |
| Every flicker kind | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Still deterministic | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Hit every step | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Hit every step: 120 hits in 2 seconds start at most 6 flashes, 3 in any second |
| Hit and explosion | `tests/unit/game/flashLimiter.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Setting on in the outpost | `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 |
| Zone transition | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Applies at once | `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Vitest passed 2026-12-22 at 80c6db36 — Applies at once: the next update follows the setting, both ways |
| First start | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
| Second start | Planned check in `tests/unit/engine/reduceFlashing.test.ts` | Collex-lmux | Pending |
