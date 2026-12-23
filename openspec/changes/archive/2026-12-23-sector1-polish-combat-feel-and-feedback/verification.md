# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player melee strike triggers multi-channel feedback | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-sector1-feedback | `npm test` passing (suite passed 2026-12-22) |
| Player dodge-cancel initiates immediate channels | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-sector1-feedback | `npm test` passing (suite passed 2026-12-22) |
| Critical hit triggers deterministic hitstop | `tests/unit/game/screenFeedback.test.ts`, `tests/unit/game/loop.test.ts` | bd-sector1-hitstop | PASS 2026-12-22 at 1952c81a — After the approved two-frame pause at 60 Hz the loop resumed with one fixed step. |
| Camera trauma disabled under reduced motion | Planned unit test (`tests/unit/sim/camera-effects.test.ts`) | bd-sector1-trauma | `npm test` passing (suite passed 2026-12-22) |
| Telemetry disabled via player options | Planned unit test (`tests/unit/fx/worldText.test.ts`) | bd-sector1-telemetry | `npm test` passing (suite passed 2026-12-22) |
| Zero allocation object pooling for damage text | Planned unit test (`tests/unit/fx/worldText.test.ts`) | bd-sector1-telemetry | `npm test` passing (suite passed 2026-12-22) |
| Boss heavy telegraph rendering | Planned browser test (`tests/browser/worldText.browser.test.ts`) | bd-sector1-telegraph | `npm run test:browser` passing (suite passed 2026-12-22) |
| Persistent paint decals across sector run | Planned browser test (`tests/browser/levelView.browser.test.ts`) | bd-sector1-decals | `npm run test:browser` passing (suite passed 2026-12-22) |
