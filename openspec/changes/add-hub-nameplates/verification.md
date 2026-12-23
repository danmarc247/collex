# Verification for add-hub-nameplates

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Always by default | `tests/unit/game/hubNameplates.test.ts`, `tests/e2e/hub-nameplates.spec.ts` | Collex-yp4t.1 | PASS (2026-12-22, 80c6db36+local) Vitest and Playwright |
| On hover or nearby | `tests/unit/game/hubNameplates.test.ts`, `tests/e2e/hub-nameplates.spec.ts` | Collex-yp4t.1 | PASS (2026-12-22, 80c6db36+local) Vitest and Playwright |
| Leave the hub | `tests/unit/game/hubNameplates.test.ts` | Collex-yp4t.1 | PASS (2026-12-22, 80c6db36+local) Vitest |
| Recognize the crew | `tests/unit/game/hubNameplates.test.ts` | Collex-yp4t.2 | PASS (2026-12-22, 80c6db36+local) Vitest |
| Start or finish a talk | `tests/unit/hud/conversation.test.ts` | Collex-yp4t.2 | PASS (2026-12-22, 80c6db36+local) Vitest |

Owner review 14 on 23 December 2026 — Change approved once applied. Keep crew labels and keep the yellow guide marker clear of the HUD.

Owner decision 14 applied (Collex-onxi). The guided label gets first placement clear of HUD panels. Chromium checks at 640×360, 1280×720 and 3840×2160 passed. The updated tutorial E2E assertion awaits the next scheduled run.
