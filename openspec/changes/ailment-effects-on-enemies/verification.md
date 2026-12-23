# Verification for ailment-effects-on-enemies

Chromium runs use WebGL 2 with the software renderer. Not checked: WebGPU by eye and the sounds by ear; both belong to the owner check in Debug → REVIEW `combo-effects`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A combo in the event list | `tests/unit/sim/ailmentEvents.test.ts` | Collex-iaxi.10 | Vitest passed 2026-12-23; TypeScript narrows both events without a cast |
| Each combo has its own effect | `tests/unit/fx/ailments/comboCues.test.ts`, `tests/browser/enemyAilments.browser.test.ts` | Collex-iaxi.10 | Vitest and Chromium passed 2026-12-23: five different rings, all five drawn in a real level |
| Many combos at once | `tests/unit/fx/ailments/comboCues.test.ts` | Collex-iaxi.10 | Vitest passed 2026-12-23: 12 rings, 3 with particles |
| Each combo has its own sound | `tests/unit/audio/comboSounds.test.ts` | Collex-iaxi.10 | Vitest passed 2026-12-23: five sounds, each below 1 s |
| Radius and lifetime | `tests/unit/fx/ailments/slagMarks.test.ts`, `tests/unit/sim/ailmentEvents.test.ts`, `tests/browser/enemyAilments.browser.test.ts` | Collex-iaxi.10 | Vitest and Chromium passed 2026-12-23: radius 3.5 m, half filled at half time, gone with the cloud |
| Four ailments look different | `tests/browser/enemyAilments.browser.test.ts` | Collex-s3d2 | Chromium passed 2026-12-23: every pair differs in colour and in grey |
| Draw calls in a crowd | `tests/browser/enemyAilments.browser.test.ts` | Collex-iaxi.11 | Chromium passed 2026-12-23: same number of draw calls with ailments on chassis enemies, drone and boss |
| Still patterns | `tests/browser/enemyAilments.browser.test.ts` | Collex-s3d2 | Chromium passed 2026-12-23: the pattern time stays 0 with reduced motion and with reduced flashing |
| Area attack on a crowd | `tests/unit/fx/ailments/callouts.test.ts` | Collex-s3d2 | Vitest passed 2026-12-23 |
| Ailment used up by a combo | `tests/unit/fx/ailments/callouts.test.ts` | Collex-s3d2 | Vitest passed 2026-12-23 |
| Effects on WebGL 2 | `tests/browser/enemyAilments.browser.test.ts` | Collex-iaxi.11 | Chromium passed 2026-12-23: no renderer fault and no console error |

Pictures: `review/2026-12-23-combo-effects/before/` and `after/`, the same ten scenes.
