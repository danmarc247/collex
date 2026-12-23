# Verification for clarify-opening-feedback

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Opening choices | `tests/unit/game/rosterBackup.test.ts`, `tests/unit/hud/titleAndPrologueMenu.test.ts`, `tests/e2e/new-game.spec.ts`, `tests/e2e/hub-nameplates.spec.ts` | Collex-yc4r.1 | PASS (2026-12-22, be41f62c+local) Chromium and Vitest |
| Manual Scrip | `tests/unit/sim/loot.test.ts`, `tests/unit/game/simSteps.test.ts`, `tests/browser/hud.browser.test.ts` | Collex-yc4r.2 | PASS (2026-12-22, be41f62c+local) Mixed drops, rebound Interact and station priority |
| Decoy lifetime | `tests/unit/fx/decoys.test.ts`, `tests/e2e/crowd-performance.spec.ts` | Collex-yc4r.3 | PASS (2026-12-22, be41f62c+local) Sprite lifetime and renderer budget |
| Escalation cues | `tests/unit/audio/tensionFoley.test.ts`, `tests/unit/game/zoneTension.test.ts` | Collex-yc4r.3 | PASS (2026-12-22, be41f62c+local) Transition delivery and cue limits |

The first crowd run compiled the skinned silhouette on demand. After attaching it before shader warm-up the same 50-enemy test linked no programs in combat. Draw calls measured 113 in the quiet scene and 139 in the crowd against the mid-tier budget of 300. Software rendering does not establish hardware frame rates.

At 640×360 the clearance panel uses less vertical spacing so the current subtitle stays readable. The deferred title checks wait for the real controls before interacting. The save migration checks cover both legacy level 99 and invalid level 100.
