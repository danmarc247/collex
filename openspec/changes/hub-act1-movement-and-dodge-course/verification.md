# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Dry concrete zero-overshoot stop | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — snappy start reaches >= 55% on step 1 and 100% within 3 steps, then dry-stops with zero overshoot |
| Wet asphalt subtle momentum | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Cyan paint speed boost | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost |
| Ochre ferrofluid drag and squelch | `tests/unit/sim/heroLocomotion.test.ts` and `tests/unit/sim/rulebook-loop-movement.test.ts` and `tests/unit/sim/hubSprintAndRack.test.ts` | — | Vitest passed 2026-12-22 at 781e7313 — surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost · ochre slows movement and routes each concrete footfall to wet squelch · exposes metadata for all 4 traction surface strips with expected physics characteristics |
| Slalom post tangential slide | `tests/unit/sim/heroLocomotion.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — projectTangentialSlide preserves tangential speed on 30-deg grazing wall contact |
| Sprint gate timer start and stop | `tests/unit/sim/hubSprintAndRack.test.ts` | — | Vitest passed 2026-12-22 at 80c6db36 — transitions idle -> running -> finished deterministically across fixed ticks and updates LED best record |
| Updating best tick score | `tests/unit/sim/hubSprintAndRack.test.ts` and `tests/unit/engine/hubMovementCourseView.test.ts` | — | Vitest passed 2026-12-22 at 781e7313 — updates best-tick score only when a completed run beats the previous minimum · renders wall LED best-tick board DataTexture adjacent to exit gate and re-rasterizes only on change |
| Dodge afterimage rendering | Planned check in `tests/unit/engine/hubMovementCourseView.test.ts` | — | Planned browser test (`hubMovementCourse.browser.spec.ts`) |
| WebGPU and WebGL 2 fallback execution | Planned check in `tests/unit/engine/hubMovementCourseView.test.ts` | — | Planned e2e test (`hubMovementCourse.e2e.spec.ts`) |
