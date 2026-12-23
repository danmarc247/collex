# Verification for key-rebinding

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Defaults | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Defaults include both dodge keys and both dodge buttons |
| Pad table is data | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Reassigning button zero to interact stops attack and triggers only on the edge |
| Live change | `tests/unit/rulebook/camera-controls.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at ed87d726 — live remap moves attack from J to K without recreating input |
| Bind a key | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Stim changes from Q to V and the label updates |
| Cancel | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Escape cancels dodge capture and keeps Controls open |
| Timeout | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Capture expires after eight seconds |
| No action while capturing | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Space is consumed during capture |
| Pad capture | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Standard controller button 3 captured on an edge |
| Swap | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Swap assigns Space to Stim and Q to Dodge |
| Replace blocked | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Replace disabled for the sole inventory key |
| Replace | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Replace leaves ShiftLeft on Dodge |
| Same action twice | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Duplicate attack binding leaves the row intact |
| Escape refused | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Escape cannot become the new binding |
| Locked mouse buttons | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Mouse buttons 0 through 2 remain reserved |
| Last binding | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Removing the last Stim input is refused |
| Reset one | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Individual reset restores Stim to Q |
| Reset all | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Confirmed reset restores defaults |
| Reset all can be cancelled | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Cancelling reset retains the edited controls |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Stim on V and a pad remap survive reload from local storage and IndexedDB |
| Bad entry | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Bad entries reset per action while valid keys, pad buttons and volume survive |
| Old settings | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Old settings keep all four volumes and supply keyboard and pad defaults |
| Rows | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Twelve core rows and seven controller rows rendered |
| Pad layout unknown | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Unknown gamepad layout disables controller slots |
| Accessible name | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Dodge input announces slot, binding and change action |
| Announcement | `tests/browser/controls.browser.test.ts` | Collex-u1f | Vitest Chromium passed 2026-12-22 at 0b6f53a8 — Live status announces Stim is now V |
| Clean screens | `tests/e2e/a11y.spec.ts` | Collex-u1f | PASS 2026-12-22 at 254ad494 — Playwright axe checked all seven screens at both sizes with zero serious or critical findings |
| A violation fails the run | `tests/e2e/a11y.spec.ts` | Collex-u1f | PASS 2026-12-22 at 254ad494 — Injecting an unnamed settings button produced a button-name error identifying its selector |
| Report | `tests/e2e/a11y.spec.ts` | Collex-u1f | PASS 2026-12-22 at 254ad494 — Playwright attached JSON per screen and size including minor focus-order-semantics findings for the bag |
