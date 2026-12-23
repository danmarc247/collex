# Verification for hit-feedback-table

The owner approved the five-cue preview on 2026-12-22. The loop uses the shared table. Displayed flash opacity is capped at 0.25.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Every row is reached | `tests/unit/feedback/feedbackTable.test.ts` | Collex-9gu | PASS 2026-12-22 at 3c670af0 — All 13 table rows match the specified freeze, shake, flash color, opacity and pulse. |
| Loop holds no number | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | Vitest passed 2026-12-22 at 29809a55 — the composition root delegates hit-stop and shake tuning |
| Boss death now has an effect | `tests/unit/game/screenFeedback.test.ts`, `tests/browser/feedback.browser.test.ts` | Collex-9gu | PASS 2026-12-22 at 1952c81a — The approved Understudy cue holds four steps with 0.85 shake and requests white at 0.3. The displayed flash stops at 0.25 and zero shake scale keeps the camera still. |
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
| Elite hit | `tests/unit/game/screenFeedback.test.ts` | Collex-9gu | PASS 2026-12-22 at 1952c81a — The handler reads the elite trait before actors are built. A noncritical elite hit gives two steps, 0.22 shake and pulse 0.35. |

## Focused verification on 23 December 2026

At `c6b3e6a1`, The feedback table and screen feedback unit tests and the feedback browser suite passed. These cover the table values, combination rules, scaling, cooldowns and elite lookup. The fixed-camera clip remains separate.
