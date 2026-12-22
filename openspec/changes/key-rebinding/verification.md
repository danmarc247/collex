# Verification for key-rebinding

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Defaults | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Defaults include both dodge keys and both dodge buttons |
| Pad table is data | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Reassigning button zero to interact stops attack and triggers only on the edge |
| Live change | `tests/unit/rulebook/camera-controls.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at ed87d726 — live remap moves attack from J to K without recreating input |
| Bind a key | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Cancel | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Timeout | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| No action while capturing | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Pad capture | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Swap | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Replace blocked | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Replace | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Same action twice | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Escape refused | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Locked mouse buttons | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Last binding | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Reset one | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Reset all | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Reset all can be cancelled | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Stim on V and a pad remap survive reload from local storage and IndexedDB |
| Bad entry | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Bad entries reset per action while valid keys, pad buttons and volume survive |
| Old settings | `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Vitest passed 2026-12-22 at 043b9174 — Old settings keep all four volumes and supply keyboard and pad defaults |
| Rows | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Pad layout unknown | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Accessible name | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Announcement | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Clean screens | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| A violation fails the run | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
| Report | Planned check in `tests/browser/saveSettings.browser.test.ts` | Collex-u1f | Pending |
