# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Dry concrete zero-overshoot stop | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — snappy start reaches >= 55% on step 1 and 100% within 3 steps, then dry-stops with zero overshoot |
| Wet asphalt subtle momentum | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Cyan paint speed boost | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Ochre ferrofluid drag and squelch | `tests/unit/sim/heroLocomotion.test.ts` and `tests/unit/sim/rulebook-loop-movement.test.ts` | — | Vitest passed 2026-12-22 at 781e7313 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost · ochre slows movement and routes each concrete footfall to wet squelch · exposes metadata for all 4 traction surface strips with expected physics characteristics Former check `hubSprintAndRack.test.ts` preserved in Git at `f4c390ab`: the game never ran that code. |
| Slalom post tangential slide | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — projectTangentialSlide preserves tangential speed on 30-deg grazing wall contact |
| Sprint gate timer start and stop | No live check yet. Former check `hubSprintAndRack.test.ts` preserved in Git at `f4c390ab` | — | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Updating best tick score | No live check yet. Former check `hubMovementCourseView.test.ts`, `hubSprintAndRack.test.ts` preserved in Git at `f4c390ab` | — | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| Dodge afterimage rendering | No live check yet. Former check `hubMovementCourseView.test.ts` preserved in Git at `f4c390ab` | — | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |
| WebGPU and WebGL 2 fallback execution | No live check yet. Former check `hubMovementCourseView.test.ts` preserved in Git at `f4c390ab` | — | Pending: the game never ran the code this covered and it was removed on 2026-12-23 |

## Live integration audit · 23 December 2026

At `57352eb4` the base locomotion tests exercise traction and a generic tangent projection. They cannot establish that an Outpost lane or its posts exist. The course and sprint gate implementations and their tests were removed from the live tree in `f4c390ab`. The lane, timer, display, course effects and combined tests are open again. Keep the existing traction coverage when rebuilding or retiring the course.
