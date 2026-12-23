# Verification for act4-finale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Run without a browser | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — 3600 headless frames read neither clock and land on the exact collapse boundaries |
| Idle does nothing | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — update before start does nothing |
| Pullback end | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — 3600 headless frames read neither clock and land on the exact collapse boundaries |
| Run end | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — 3600 headless frames read neither clock and land on the exact collapse boundaries |
| Hold begins | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — snap, then black hold, then prompt at the exact boundaries |
| Prompt at 59.55 s | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — 3600 headless frames read neither clock and land on the exact collapse boundaries |
| Halfway gain | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — halfway through the collapse the master gain and sine sweep have independent targets |
| Sweep value | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — halfway through the collapse the master gain and sine sweep have independent targets |
| Hard mute | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — audio hard-mutes once, late in the snap, and dispose does not mute twice |
| Overlay in hold | `tests/browser/hud.browser.test.ts`, `tests/e2e/collapse.spec.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — Chromium saw the overlay with no prompt at step 3000. The HUD and conversation hide while subtitles remain |
| Prompt click in test mode | `tests/e2e/collapse.spec.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — Playwright clicked the prompt at 60 seconds and observed no navigation and a null game error after another frame |
| Input captured | `tests/e2e/collapse.spec.ts`, `tests/unit/game/loop.test.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — A click, Escape, inventory and scripted attack and movement left the player stationary, playing and outside attack with no menu |
| No finale elsewhere | `tests/unit/sim/flow.test.ts` | Collex-7tlk | PASS 2026-12-22 at 04d9e5d4 — Depth 10 descended to 11. Sector IV returned to its hub after frost_monolith in tests/unit/sim/sectorTransitions.test.ts. Compiled Ink rejected chapter 16 in both locations with chapter 15 told and knowledge 100 in tests/unit/story/chapterUnlocks.test.ts. |
| Due | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Not due | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Ring positions | `tests/unit/sim/wetRoomFinale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Ring positions |
| HUD relabel | `tests/browser/finaleHud.browser.test.ts` | Collex-7tlk | PASS 2026-12-22 at 2a419936 — Chromium checked visible dock labels, accessible names, radar hiding and restoration on leaving the arena. Owner approved the finale HUD on 2026-12-22. |
| No exit | `tests/unit/sim/wetRoomFinale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — No exit |
| Address by distance | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Address by time | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| No attack in Address | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Refusing at the pivot is final | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Same hash twice | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Retry after a death | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| All wake | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — All wake |
| Faster recovery | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Faster recovery: a stand-in recovers in half the steps |
| Lie flat | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Lie flat, then the Sovereign rises |
| Ensemble ends | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| The arbitrator does not fight | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7tlk | PASS 2026-12-22 at 04d9e5d4 — During 120 steps attacking toward the unbreakable chair, the Sovereign was the only enemy and only it and the player had health. |
| Boss defeated | `tests/unit/sim/finaleRuntime.test.ts` and `tests/unit/story/compile.test.ts` and `tests/unit/story/finaleNarrator.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — Boss defeated · chapter 17 is reached from the finale and marks itself seen · the defeat replaces what was still waiting to be said, and tells the renewal |
| A swing already under way | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — attacks throughout the first 60 core steps leave the countdown running |
| Burned down to nothing | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — burning to 0 health opens the core too |
| Nobody attacks while the core asks | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — the core stays open at 0 health, and nobody attacks while it asks |
| Standing still is an answer | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — Standing still refuses |
| Changing the answer | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| No refusal to give | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Told at the pivot | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Standing still by accident | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Notice at the open core | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| No notice when refusal is not possible | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Last words | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Eight seconds | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Attack resets | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Not allowed | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Attack breaks it | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Choice appears at 480 | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| A second Silence | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — Attack breaks it |
| Gates | `tests/unit/story/compile.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — fourteen trust and the pen offer all three refusals at the pivot |
| Timeline of a refusal | `tests/unit/game/endingPersistence.test.ts` | Collex-7tlk | PASS 2026-12-22 at 152013bc — Saved at refusal, waited for conversation close and ran hexadecimal text for 120 steps, cursor for 60 and Collapse at step 180. Chromium verified the text, cursor and input capture in tests/browser/finaleHud.browser.test.ts. |
| Renewal | `tests/unit/game/endingWatch.test.ts` and `tests/unit/story/compile.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 781e7313 — renewal never starts it · chapter 17 is reached from the finale and marks itself seen |
| Debug start | `tests/e2e/collapse.spec.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — The first presented frame with collapse=1 reported running |
| Return after a refusal | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7tlk | PASS 2026-12-22 at 69d48966 — After quiet and reload, a free-roam victory paid five items, recorded the boss, opened the exit and left the ending empty. |
| Standing still in free roam | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Endings stay as they were | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Repeat fight | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7tlk | PASS 2026-12-22 at 69d48966 — After a save round-trip the second Sovereign defeat dropped ordinary loot without another direct payout or catalyst increase. |
| Refusal keeps the character | `tests/unit/game/newGame.test.ts` | Collex-7tlk | PASS 2026-12-22 at f193cb87 — After the final prompt the saved character kept gear, progress and free roam in Outpost V. Owner retained roster labels on 2026-12-22. |
| Reload mid-collapse | `tests/e2e/refusal-reload.spec.ts` | Collex-7tlk | PASS 2026-12-22 at f193cb87 — Chromium resumed the saved character from the roster at 30 s in Outpost V with ending history and no restarted Collapse. |
| Second ending | `tests/unit/game/endingPersistence.test.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — Separate story sessions reached quiet, audit and quiet again. History retained only quiet then audit |
| Test mode | `tests/unit/game/endingPersistence.test.ts`, `tests/e2e/collapse.spec.ts` | Collex-7si | PASS 2026-12-22 at b0210e63 — Test mode started Collapse without calling persist on refusal. Chromium found no character or ending record after the prompt |
| Refusal is not a boss kill | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Refusal is not a boss kill |
| Renewal keeps the save | `tests/unit/game/newGame.test.ts` | Collex-7tlk | PASS 2026-12-22 at 589bc945 — Chapter 17 renewal round-tripped through the roster slot and Ink save, restoring level 30 in Outpost V with the same inventory, 15 zones cleared, boss defeat and free roam. |
| Unlock table | `tests/unit/story/chapterUnlocks.test.ts` | Collex-7tlk | PASS 2026-12-22 at 775b2c05 — 30 compiled Ink cases covered chapters 1 through 17, including knowledge thresholds, prior chapters, one-time triggers and the Outpost IV and V gates. |
| Sector entry unlocks chapter 1 | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Sector entry unlocks chapter 1; Takes arrive card first and drain as barks |
| Chapter 2 needs a cleared sector or a death | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Chapter 2 needs a cleared sector or a death; Talks open at their station |
| Chapter 3 follows the Foundry or forty kills | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Chapter 5 needs depth two and knowledge twenty | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Chapter 7 needs deaths or friction at the Gaffer | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Chapter 10 needs compliance 55 and 150 kills | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Talk chapters wait for their station | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Chapter gap and once only | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| A full run unlocks every chapter once | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — A full run unlocks every chapter once, in told order, and ends in the finale |
| Finale needs chapter 15 and knowledge ninety | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| No finale on a Stacks floor | `tests/unit/story/director.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — A full run unlocks every chapter once, in told order, and ends in the finale |
| The campaign tells every chapter without a Stacks floor | `tests/unit/story/deepSectorNarrative.test.ts` | Collex-7si | Vitest passed 2026-12-22 at ed87d726 — sixteen chapters in told order, Stacks detour false |
| The station panel starts a talk chapter | `tests/unit/story/storyIntegration.test.ts` and `tests/unit/story/deepSectorNarrative.test.ts` | Collex-7si | Vitest passed 2026-12-22 at ed87d726 — calls greet on station open: starts ready talk chapter, falls back to vendor greeting, skips exit · Marguerite's chapter plays only where Marguerite works · Philippa's chapter does not play at Kroll's terminal |
| Weapon raised | `tests/unit/story/compile.test.ts` | Collex-7si | Vitest passed 2026-12-22 at ed87d726 — raising the weapon at friction 0 leaves the encounter unresolved · raising the weapon at friction 40 leaves the encounter unresolved |
| Sovereign down | `tests/unit/story/compile.test.ts` and `tests/unit/story/finaleNarrator.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — chapter 17 is reached from the finale and marks itself seen · the defeat replaces what was still waiting to be said, and tells the renewal |
| Lines may repeat | `tests/unit/story/finaleNarrator.test.ts` and `tests/unit/story/finaleCues.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — reactions may repeat in a new attempt, scenes are told once per character · Retry after a death: a reloaded story still knows that the Sovereign has risen |
| Long scenes are heard in full | `tests/unit/story/finaleNarrator.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 7a54b7d4 — a long scene comes one line at a time, complete and in order · the defeat replaces what was still waiting to be said, and tells the renewal · a death silences the scene · last words open the choice even while the entrance is still being told |
| Silence during the fight | `tests/unit/sim/finale.test.ts` and `tests/unit/story/finaleCues.test.ts` and `tests/unit/story/deepSectorNarrative.test.ts` | Collex-7si | Vitest passed 2026-12-22 at ed87d726 — the last words know that the Sovereign stands · the last words open a choice, from the Ensemble and from the Sovereign phase · a silence in the fight offers the same last words as at the pivot |
| One line during a fight | `tests/unit/hud/storyLineQueue.test.ts` and `tests/browser/stageHud.browser.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| The fight pauses | `tests/unit/hud/storyLineQueue.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| A fight begins | `tests/unit/hud/storyLineQueue.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Five barks | `tests/unit/hud/storyLineQueue.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Subtitles off | `tests/browser/hud.browser.test.ts` and `tests/unit/hud/hintsAndToasts.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Conversation with subtitles | `tests/browser/hudPolish.browser.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Told once | `tests/browser/hudPolish.browser.test.ts` and `tests/unit/story/subtitles.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Closing lines first | `tests/browser/stageHud.browser.test.ts` and `tests/unit/finale/stageHud.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Entrance in peace | `tests/unit/finale/finaleLink.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Tern waits for the player | `tests/unit/finale/finaleLink.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Reading is not standing still | `tests/unit/finale/finaleLink.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Narration inside a spoken line | `tests/unit/hud/storyLines.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| The speaker changes | `tests/unit/hud/storyLines.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| One speaker on the page | `tests/unit/hud/storyLines.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Seated speaker | `tests/unit/actors/finaleCast.test.ts` and `tests/unit/sim/wetRoomFinale.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Nothing is lost | `tests/unit/hud/storyLineQueue.test.ts` and `tests/unit/story/finaleNarrator.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Nothing else is told in the final map | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| The finale is told whatever happened on the way in | `tests/unit/story/spec.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Granting Tier 5/6 Paradox rewards on boss defeat | `tests/unit/sim/finaleRewards.test.ts` | Collex-7si | Vitest passed 2026-12-23 |
| Triggering final ending transition sequence | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-23 |

## Integrated ending checks on 23 December 2026

Playwright cases 15–18 passed in Chromium with WebGL 2 at `0513cb04`.

- [Campaign end](../../../../tests/e2e/campaign-end.spec.ts) covered the first visit, uninterrupted chapter 15, return to Outpost V and free roam.
- [Final fight](../../../../tests/e2e/campaign-final-fight.spec.ts) reached phases 1, 2 and 3 with full boss health. The player was invulnerable in this test. The closing dialogue hid the pickups until dismissal. The victory persisted without a manual save, and reload enabled the finale gate in Outpost V.
- [Refusal](../../../../tests/e2e/campaign-refusal.spec.ts) showed the warning, final words, cursor and Collapse. Reloading during Collapse resumed at Outpost V without replaying it. Re-entering the arena woke the boss.

At `2f9cbd3a`, 91 tests passed across ending persistence, ending watch, Collapse sequence and timeline, new game, roster storage and finale runtime. These checks cover Collex-7si.3.2 and Collex-7si.3.4. The owner review remains separate.
