# Verification for play-character-slots

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Empty slot | `tests/e2e/new-game.spec.ts`, `tests/e2e/zone0-tutorial-ui.spec.ts` | Collex-xbdy.1 | PASS (2026-12-22, 5fc7eba8+local) Create, cancel and confirm a class in Chromium, including at 1280×600 |
| Occupied slot | `tests/e2e/new-game.spec.ts`, `tests/e2e/title-before-level.spec.ts` | Collex-xbdy.3 | PASS (2026-12-22, 5fc7eba8+local) Direct resume in Zone 0 and arrival in Outpost-04 |
| Ownership | `tests/unit/game/newGame.test.ts` | Collex-xbdy.2 | PASS (2026-12-22, 5fc7eba8+local) Reject stale reloads, retain inventory and story per character, ignore a late save after deletion and slot reuse |

The two-slot Chromium test switches back to the original character after creating the second and checks both autosaves in IndexedDB (500 and 0 Scrip respectively). The browser tests reject a blocked roster write and exercise accessibility with a saved character alongside empty slots. The test harness keeps its separate campaign fixture storage. The normal title never starts a session without a character.

Collex-xbdy.4 (2026-12-22) extends the occupied-slot and ownership checks. `tests/e2e/character-floor.spec.ts` loads a level 8 save, selects the character once and verifies Corroded Noir floor 3 in the next autosave. `tests/browser/startup.browser.test.ts` exercises two open pickers. `tests/unit/game/newGame.test.ts` switches characters while the first save loads and checks that progress stays with the original owner.

Owner review 11 on 23 December 2026 — Approved. Keep character slots and the backup button.
