# Verification for guide-first-outpost

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Speakers | `tests/unit/game/hubNameplates.test.ts`, `tests/e2e/hub-nameplates.spec.ts` | Collex-oyls.1 | PASS (2026-12-22, 8263c183+local) Speaker cue, ambient crew, hover, proximity and station dialogue. |
| Introduction | `tests/unit/game/hubAccess.test.ts`, `tests/unit/game/hubNameplates.test.ts` | Collex-oyls.1 | PASS (2026-12-22, 8263c183+local) Zone 0 crossing, Kroll then Pell through station routing, projected guidance follows movement and hands off to the gate. |
| Bypass | `tests/unit/game/hubNameplates.test.ts`, `tests/e2e/hub-nameplates.spec.ts` | Collex-oyls.1 | PASS (2026-12-22, 8263c183+local) Direct hub start, inactive introduction, departure at either step and return leave guidance off. |

Chromium WebGL 2 also exercised `tests/e2e/zone0-tutorial-ui.spec.ts` from new slot creation through Zone 0, the Kroll edge marker and Pell handoff. Review images are under `review/2026-12-22/outpost/`.

Owner review 14 on 23 December 2026 — Change approved once applied. Keep crew labels and keep the yellow guide marker clear of the HUD.

Owner decision 14 applied (Collex-onxi). The guided label gets first placement clear of HUD panels. Chromium checks at 640×360, 1280×720 and 3840×2160 passed. The updated tutorial E2E assertion awaits the next scheduled run.
