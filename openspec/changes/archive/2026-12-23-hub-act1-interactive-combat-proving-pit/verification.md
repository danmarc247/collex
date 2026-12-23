# Verification: Ballistics & Calibration Proving Bay

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Select single standin target | `tests/unit/sim/provingBay.test.ts` | bd-proving-1 | Vitest passed 2026-12-22 at 80c6db36 — supports all 3 selectable configurations with expected target counts and defense profiles |
| Select armored elite target | `tests/unit/sim/provingBay.test.ts` | bd-proving-1 | Vitest passed 2026-12-22 at 80c6db36 — supports all 3 selectable configurations with expected target counts and defense profiles · applies armor/damage reduction, shield-first absorption, and 6-tick hit-flash |
| Idle reset after three seconds | `tests/unit/sim/provingBay.test.ts` | bd-proving-2 | Vitest passed 2026-12-22 at 80c6db36 — auto-resets dummy HP, shield, and lingering ailments after 180 idle steps, and resets immediately via console |
| Emit rolling DPS and hit stats | `tests/unit/sim/provingBay.test.ts` | Collex-q20t | PASS 2026-12-23. Live melee and projectile hits, skills, a 300-step window and emitted telemetry. |
| Prevent stimpack consumption and death | `tests/unit/sim/provingSafety.test.ts` | Collex-q20t | PASS at b7688969. Commands and automatic injections heal without a charge in the bay. Fatal hits and burns reset position and HP. The same level 20 hit outside costs 90 of 900 Scrip. |
| Render hit-flash on damage | `tests/unit/engine/provingDummies.test.ts` and `tests/unit/sim/provingBay.test.ts` | Collex-q20t | Six-tick pulse, target isolation, material decay and reuse. |
| Display HUD telemetry card | `tests/browser/sceneReview.browser.test.ts` | Collex-v6wy | PASS 2026-12-23. [WebGL 2 training bay](../../../../docs/engineering/media/decisions/proving-bay.png) after a live halberd hit, with the feed and card mounted in the fixture. |

The old tests used a separate player model. The live command and combat paths bypassed those safeguards. Three regression cases failed before the fix. The game now checks the player's position at injection or impact, before the next bay update.

At `ceaf7d2c`, [Teddy's console](../../../../docs/engineering/media/decisions/proving-console.png) selects all three modes without requiring gear. `tests/browser/hud.browser.test.ts` checks repeated selection and gear rerolls. `tests/unit/sim/provingBay.test.ts` checks the console and P shortcut in one command queue. The owner accepted the layout in [decision 19](../../../../docs/engineering/owner-review.md).

Owner review 19 on 23 December 2026 — Approved. Keep the training console.
