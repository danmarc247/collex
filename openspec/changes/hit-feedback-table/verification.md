# Verification for hit-feedback-table

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every row is reached | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Loop holds no number | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 29809a55 — the composition root delegates hit-stop and shake tuning |
| Boss death now has an effect | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Crit on a trash enemy | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Killing a trash enemy counts once | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Unknown events | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 7a54b7d4 — step, splat and bark contribute no visual impulse |
| Barrel next to a hurt | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Clamp | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Shake builds up | `tests/unit/sim/camera-effects.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 29809a55 — shake accumulates from 0.4 to 0.75 and saturates at one |
| Longer hit-stop wins | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Two steps | `tests/unit/game/screenFeedback.test.ts` and `tests/unit/game/loop.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 7a54b7d4 — a hurt freezes two 60 Hz frames and releases the third · a player hit skips two frames without banking missed steps |
| Test mode | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Mob of runners | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Boss inside the window | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Boss death, reduced motion | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Hurt, reduced motion | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Half shake | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Flash off | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Bad saved value | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Elite hit | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
