# Verification for hit-feedback-table

The table and reducer tests cover the proposed values. Normal play still uses the current feedback-effects tuning until owner review. Boss and elite loop integration are tracked separately.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every row is reached | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — All 13 table rows match the specified freeze, shake, flash color, opacity and pulse. |
| Loop holds no number | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 29809a55 — the composition root delegates hit-stop and shake tuning |
| Boss death now has an effect | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
| Crit on a trash enemy | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — A nonlethal crit on trash gives two steps, 0.22 shake, no flash and 0.35 pulse. |
| Killing a trash enemy counts once | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — A killing hit paired with an ordinary death yields one 0.16 impulse. |
| Unknown events | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 7a54b7d4 — step, splat and bark contribute no visual impulse |
| Barrel next to a hurt | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Explosion and hurt in either order yield three steps, 0.6 shake, 0.25 crimson flash and 0.6 pulse. |
| Clamp | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Combined boss and player deaths give four steps and 0.9 shake. |
| Shake builds up | `tests/unit/sim/camera-effects.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 29809a55 — shake accumulates from 0.4 to 0.75 and saturates at one |
| Longer hit-stop wins | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — A three-step request replaces one remaining step. A subsequent two-step request leaves three. |
| Two steps | `tests/unit/game/screenFeedback.test.ts` and `tests/unit/game/loop.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 7a54b7d4 — a hurt freezes two 60 Hz frames and releases the third · a player hit skips two frames without banking missed steps |
| Test mode | `tests/browser/fixedStepHooks.browser.test.ts`, `tests/e2e/boot.spec.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Chromium test hooks replay a boss death cue and a control frame. Both advance exactly 30 steps with identical snapshots. Production test mode also passes explicit-step and idle checks. |
| Mob of runners | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — The reducer freezes on steps 0 and 9 only. Shake, flash and pulse still apply at steps 3 and 6. |
| Boss inside the window | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Boss and explosion requests bypass the cooldown two steps after a hurt freeze ends. |
| Boss death, reduced motion | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Reduced boss feedback has no freeze or shake and a white 0.15 flash. |
| Hurt, reduced motion | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Reduced hurt feedback retains a crimson 0.15 flash and 0.6 pulse. |
| Half shake | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — The proposed explosion row with a saved 0.5 shake scale returns 0.3 shake and three freeze steps. |
| Flash off | `tests/unit/feedback/feedbackTable.test.ts`, `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Zero flash removes hurt opacity and retains 0.6 pulse in both table and screen handler. |
| Bad saved value | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — Old settings default to 1. Stored scales of 3 and -1 clamp to 1 and 0 without disturbing master volume. |
| Elite hit | Planned check in `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Pending |
