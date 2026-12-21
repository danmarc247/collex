# Verification: menu-screen-motion

Run on 2026-12-21 on a clean export of commit f4bf794 (feature commit e0e2ca1). The look itself (does it feel right) still waits for the owner's approval, task 1.3.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Menu opens | tests/browser/screenMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Title screen | tests/browser/screenMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Menu closes | tests/browser/screenMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Reopened while closing | tests/browser/screenMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Interactive at once | tests/browser/hudMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Rapid toggling | tests/browser/kineticUi.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Test mode | tests/unit/engine/motionRollCounter.test.ts | Collex-nlh5 | Vitest pass, 2026-12-21, f4bf794 |
| Setting on | tests/browser/hudMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
| Screen motion off | tests/browser/screenMotion.browser.test.ts | Collex-nlh5 | Vitest Chromium pass, 2026-12-21, f4bf794 |
