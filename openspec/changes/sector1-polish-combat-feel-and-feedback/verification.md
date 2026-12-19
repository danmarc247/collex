# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Player melee strike triggers multi-channel feedback | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-sector1-feedback | `npm test` passing |
| Player dodge-cancel initiates immediate channels | Planned unit test (`tests/unit/sim/combat.test.ts`) | bd-sector1-feedback | `npm test` passing |
| Critical hit triggers deterministic hitstop | Planned unit test (`tests/unit/sim/camera-effects.test.ts`) | bd-sector1-hitstop | `npm test` passing |
| Camera trauma disabled under reduced motion | Planned unit test (`tests/unit/sim/camera-effects.test.ts`) | bd-sector1-trauma | `npm test` passing |
| Telemetry disabled via player options | Planned unit test (`tests/unit/fx/worldText.test.ts`) | bd-sector1-telemetry | `npm test` passing |
| Zero allocation object pooling for damage text | Planned unit test (`tests/unit/fx/worldText.test.ts`) | bd-sector1-telemetry | `npm test` passing |
| Boss heavy telegraph rendering | Planned browser test (`tests/browser/worldText.browser.test.ts`) | bd-sector1-telegraph | `npm run test:browser` passing |
| Persistent paint decals across sector run | Planned browser test (`tests/browser/levelView.browser.test.ts`) | bd-sector1-decals | `npm run test:browser` passing |
