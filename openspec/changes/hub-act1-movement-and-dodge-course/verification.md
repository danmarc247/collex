# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Dry concrete zero-overshoot stop | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — snappy start reaches >= 55% on step 1 and 100% within 3 steps, then dry-stops with zero overshoot |
| Wet asphalt subtle momentum | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Cyan paint speed boost | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Ochre ferrofluid drag and squelch | `tests/unit/sim/heroLocomotion.test.ts` | — | Pending — Verify squelch audio as well as drag. Related check at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Slalom post tangential slide | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — projectTangentialSlide preserves tangential speed on 30-deg grazing wall contact |
| Sprint gate timer start and stop | `tests/unit/sim/hubSprintAndRack.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — transitions idle -> running -> finished deterministically across fixed ticks and updates LED best record |
| Updating best tick score | `tests/unit/sim/hubSprintAndRack.test.ts` | — | Pending — Verify the wall display updates after a personal best. Related check at 80c6db36 — updates best-tick score only when a completed run beats the previous minimum |
| Dodge afterimage rendering | Planned check in `tests/unit/engine/hubMovementCourseView.test.ts` | — | Planned browser test (`hubMovementCourse.browser.spec.ts`) |
| WebGPU and WebGL 2 fallback execution | Planned check in `tests/unit/engine/hubMovementCourseView.test.ts` | — | Planned e2e test (`hubMovementCourse.e2e.spec.ts`) |
