# Verification for guide-final-hostiles

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| A wall hides the nearest survivor | `tests/unit/hud/cleanupRoute.test.ts` | Collex-23wm.1 | Vitest run 2026-12-27 passed |
| Radar guidance yields to pins | `tests/browser/minimapRoute.browser.test.ts` | Collex-23wm.1 | Vitest Chromium run 2026-12-27 passed |
| An active pack loses the short route | `tests/unit/sim/campaignXp.test.ts` | Collex-23wm.2 | Vitest run 2026-12-27 passed |
