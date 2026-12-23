# Verification

| Scenario | Test | Bead | Evidence |
| --- | --- | --- | --- |
| Start from title | `tests/browser/debugQuickStart.browser.test.ts` | Collex-ws16.1 | Chromium passed 2026-12-23 at f4bd0edf. An occupied first slot resets while the fifth slot stays intact. |
| Test a build | `tests/unit/game/debugBuilds.test.ts` | Collex-ws16.1 | Vitest passed 2026-12-23 at f4bd0edf. All 21 presets checked for level, XP, weapon, gear and action eligibility. |
| Travel | `tests/unit/game/debugBuilds.test.ts` | Collex-ws16.1 | Vitest passed 2026-12-23 at f4bd0edf. Direct entry into 22 campaign destinations. Browser checks cover the review links. |

Live Chromium with WebGL 2 also exercised the occupied-slot reload, the level 27 Arc Technician, travel to Amber Dew and the level 1 Optic Marksman. The complete verification run stopped on concurrent unit failures. All failed cases subsequently passed in focused runs.
