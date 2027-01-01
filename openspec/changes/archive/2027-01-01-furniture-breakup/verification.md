# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Pieces belong to their kind | `tests/unit/view/breakup/pieces.test.ts` | Collex-0xws.1 | Passed 2026-12-30 |
| Direction of the blow | `tests/unit/view/breakup/flight.test.ts`, `tests/unit/view/breakup/breakup.test.ts` (five blows from eight sides, all kinds), `breakup.test.ts` (blow read from events) | Collex-0xws.3 | Passed 2026-12-30 |
| Same blow, same flight | `tests/unit/view/breakup/flight.test.ts` | Collex-0xws.3 | Passed 2026-12-30 |
| At rest on the floor | `tests/unit/view/breakup/flight.test.ts` (all kinds, six blows) | Collex-0xws.2 | Passed 2026-12-30 |
| Inside the room | `tests/unit/view/breakup/flight.test.ts` (wall, corners, standing furniture) | Collex-0xws.2 | Passed 2026-12-30 |
| A hall full of furniture | `tests/unit/view/breakup/flight.test.ts` (both limits) | Collex-0xws.2 | Passed 2026-12-30 |
| Ready before the first break | `tests/browser/propsSmashView.browser.test.ts` | Collex-0xws.1 | Passed 2026-12-30 (WebGL 2) |
| Same game | `tests/unit/view/breakup/breakup.test.ts` (300 steps with breaks, events and places compared) | Collex-0xws.2 | Passed 2026-12-30 |
| Warning on a littered floor | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.2 | Passed 2026-12-30 |
| Reduced motion | `tests/unit/view/breakup/flight.test.ts` (all kinds, six blows) | Collex-0xws.2 | Passed 2026-12-30 |
| Landing | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.5 | Passed 2026-12-30 |
| What the object was | `tests/unit/view/breakup/breakup.test.ts` | Collex-0xws.4 | Passed 2026-12-30 |

## 1 January 2027 — furniture-breakup

Windows Brave WebGPU at 1920 × 1080. The instrumented build allows the review room in the fixed step harness. The run starts with 60 idle frames, then replays 480 steps of movement, melee, rifle fire and a shot at the barrels. The triangle figures below are the largest segment-end counts. Draws are peaks. Elapsed times include the room and rendering.

[Furniture breakup measurements](comparison.md)

The timing difference includes movement, attacks and effects, so it cannot isolate upload cost. The largest spikes warrant a separate trace.

A repeat returned identical triangle and draw counts. The action means were 6.80 and 6.68 ms, with 197.1 and 185.6 ms worst frames respectively.
