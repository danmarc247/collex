# Verification for slow-game-notice

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Slow for ten seconds | `tests/unit/engine/slowFrames.test.ts`, `tests/unit/game/slowGame.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| Fast enough | `tests/unit/engine/slowFrames.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| A good second in between | `tests/unit/engine/slowFrames.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| Not played | `tests/unit/game/loop.test.ts`, `tests/unit/game/slowGame.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| Once per session | `tests/unit/game/slowGame.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| Yes | `tests/browser/slowNotice.browser.test.ts`, `tests/unit/game/restart.test.ts` | Collex-bwbi | Chromium and Vitest passed 2026-12-23. The page reload itself was not run end to end. |
| Not now | `tests/browser/slowNotice.browser.test.ts` | Collex-bwbi | Chromium passed 2026-12-23 |
| Next tier | `tests/unit/game/slowGame.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
| Lowest tier | `tests/browser/slowNotice.browser.test.ts` | Collex-bwbi | Chromium passed 2026-12-23 |
| Play goes on | `tests/browser/slowNotice.browser.test.ts` | Collex-bwbi | Chromium passed 2026-12-23 |
| Controller | `tests/browser/slowNotice.browser.test.ts` | Collex-bwbi | Chromium passed 2026-12-23 with menu actions, not with a physical controller |
| Keyboard | `tests/browser/slowNotice.browser.test.ts` | Collex-bwbi | Chromium passed 2026-12-23 |
| Always long frames | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-bwbi | Vitest passed 2026-12-23; the test was red on the code before |
| Around the limit | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-bwbi | Vitest passed 2026-12-23; the test was red on the code before |
| Two stalls in a row | `tests/unit/engine/adaptiveResolution.test.ts` | Collex-bwbi | Vitest passed 2026-12-23 |
