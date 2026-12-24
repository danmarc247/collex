# Verification: every-panel-on-every-device

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Press and hold | `tests/unit/sim/camera-input.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Auto-repeat ignored | `tests/unit/rulebook/camera-controls.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Focus loss | `tests/unit/sim/camera-input.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Shift stands still | `tests/unit/sim/camera-input.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| One key, one meaning | `tests/unit/hud/controlsHelp.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Dead zone | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Edge buttons | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Pad disconnected | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Escape refused | `tests/browser/controls.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Locked mouse buttons | `tests/browser/controls.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Last binding | `tests/browser/controls.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Bad entry | `tests/browser/saveSettings.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Old settings | `tests/browser/saveSettings.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Escape order | `tests/browser/hudScenarios.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Keys off in test mode | `tests/browser/hudScenarios.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Defaults | `tests/unit/bindings.test.ts`, `tests/browser/saveSettings.browser.test.ts` | Collex-u7qe | Vitest & Chromium passed 2026-12-24 |
| Pad table is data | `tests/unit/engine/gamepadMapping.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
| Rows | `tests/browser/controls.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Pad layout unknown | `tests/browser/controls.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Map from the gamepad | `tests/browser/padPanels.browser.test.ts`, `tests/unit/engine/gamepadMapping.test.ts` | Collex-u7qe | Vitest & Chromium passed 2026-12-24 |
| D-pad in a panel | `tests/browser/padPanels.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Map on another key | `tests/browser/boundKeys.browser.test.ts` | Collex-u7qe | Chromium passed 2026-12-24 |
| Older layout uses a panel key | `tests/unit/bindings.test.ts` | Collex-u7qe | Vitest passed 2026-12-24 |
