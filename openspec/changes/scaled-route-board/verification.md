# Verification

Each scenario is proved by a gameplay test. All results are from 2026-12-30.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Chance rises | `tests/unit/items/signatureDrops.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Never more than nine | `tests/unit/items/signatureDrops.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Below level 12 | `tests/unit/items/signatureDrops.test.ts`, `tests/unit/sim/signatureDrop.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Only this boss | `tests/unit/items/signatureDrops.test.ts`, `tests/unit/sim/signatureDrop.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Recursion contract | `tests/unit/sim/replayContracts/rewards.test.ts`: a signature relic falls on a third of first kills instead of a fifth, never one item more | Collex-mdo1.6 | Passed 2026-12-30 |
| Reference values <!-- scenario-id: enemies-elites-reference-values --> | `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| No Friction no promotion | `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Promotion at Friction 100 | `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Promotion keeps the health share | `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Elite drops | `tests/unit/rulebook/loot-tiers.test.ts`, `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Guards gate the exit | `tests/unit/rulebook/enemies.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Returning to the gate at level 27 | `tests/unit/hud/replayBoard.test.ts`: at level 27 the gate of … leads to every cleared Zone in one command (5 gates); the finale still asks for level 30 after a replay at level 27; `tests/browser/replayBoard.browser.test.ts`: one press starts the ordinary replay | Collex-mdo1.3 | Passed 2026-12-30 |
| Near the last pack | `tests/unit/sim/replayContracts/sideRoom.test.ts`: most last floors hold one, a short walk from the last pack, off the way, with the same enemies | Collex-mdo1.3 | Passed 2026-12-30 |
| Hold the ring | `tests/unit/sim/replayContracts/sideRoom.test.ts`: defence / salvage: starts with one press, wakes the nearest pack, pauses while the player is away, pays once; `tests/browser/sideRoom.browser.test.ts`: defence / salvage: prompt, ring and marker follow the work | Collex-mdo1.3 | Passed 2026-12-30 |
| Contract offers in play | `tests/unit/sim/replayContracts/state.test.ts`: a level 27 player opens the board twice without a clear: same offers, ordinary replay stays | Collex-mdo1.4 | Passed 2026-12-30 |
| Same crowd | `tests/unit/sim/replayContracts/population.test.ts`: Overpopulation: the same enemies in packs at least 30 % bigger, all on reachable floor (15 zones) | Collex-mdo1.5 | Passed 2026-12-30 |
| Hierarchy pays the same | `tests/unit/sim/replayContracts/population.test.ts`: a tenth of the ordinary enemies are elites, and the floor pays the same XP and scrip share (3 zones) | Collex-mdo1.5 | Passed 2026-12-30 |
| Targeted farming in play | `tests/unit/sim/replayContracts/rewards.test.ts`: a completed contracted zone pays as many items and as much XP as an ordinary replay | Collex-mdo1.6 | Passed 2026-12-30 |
| Horizontal mastery in play | `tests/unit/sim/replayContracts/state.test.ts`: level 30 without a contract clear enters the finale, and contracts can be played afterward; two contracts cleared alone unlock their pair, which is saved and gates nothing | Collex-mdo1.7 | Passed 2026-12-30 |
| Deploy to a Sector III zone | `tests/unit/hud/worldMap.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Live gate deployment | `tests/unit/hud/campaignProgress.test.ts`, `tests/browser/worldAtlas.browser.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Unsigned transfer | `tests/unit/hud/campaignProgress.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Last gate | `tests/unit/hud/outpostGate.test.ts`, `tests/unit/hud/campaignProgress.test.ts`, `tests/unit/story/deepSectorNarrative.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Replay from any outpost | `tests/unit/hud/replayBoard.test.ts`: the atlas follows the gates: any cleared Zone from any outpost | Collex-mdo1.3 | Passed 2026-12-30 |
| Off the path | `tests/unit/level/pointsOfInterest.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Trial Zones only | `tests/unit/level/pointsOfInterest.test.ts` | Collex-mdo1 | Passed 2026-12-30 |
| Optional | `tests/unit/architecture/simTransport.test.ts`, `tests/unit/engine/assetRecovery.test.ts`, `tests/unit/engine/hubSoundscape.test.ts` | Collex-mdo1 | Passed 2026-12-30 |

The REVIEW jumps (`replay-board`, `contract-overpopulation`, `contract-blackout`, `contract-hierarchy`, `contract-recursion`, `contract-corruption`, `side-room`) are checked in `tests/unit/game/replayReview.test.ts`.

## Time to the first fight

Bot, level 27, from the gate panel of Outpost V to the first enemy hit, three zones and three seeds per sector, loading not counted. Before: travel to the outpost of the zone, walk to its gate, deploy.

- Outpost-04: Before, median 3.8 s; Presses 3; After, median 1.4 s; Presses 1
- Outpost II: Before, median 7.0 s; Presses 3; After, median 1.9 s; Presses 1
- Outpost III: Before, median 4.7 s; Presses 3; After, median 1.6 s; Presses 1
- Outpost IV: Before, median 6.4 s; Presses 3; After, median 1.4 s; Presses 1
- Outpost V: Before, median 2.0 s; Presses 1; After, median 2.0 s; Presses 1

"Before" was replayed on the present code by the old route, not measured on an old build.

## Contracts against an ordinary replay

`CONTRACT_RUN=<contract>:<seed>:<zone> CONTRACT_OUT=<folder> npx vitest run tests/unit/playthrough/contracts.measure.test.ts`, one process per run. Level 27, rifle, tier 3 gear. Seed 1 White Void, seed 2 Splintered Web, seed 3 Bloom Gallery. Means of the three runs; every run was cleared at the first try.

- none: Minutes 10.6; Deaths 0; Health bars lost 5.1; XP 19,794; Items 41.3; Scrip 73,995; Alloy & Bolts 2,436
- Overpopulation: Minutes 9.6; Deaths 0; Health bars lost 6.9; XP 20,047; Items 50.0; Scrip 54,238; Alloy & Bolts 3,848
- Blackout: Minutes 10.4; Deaths 0; Health bars lost 5.4; XP 19,784; Items 41.0; Scrip 74,579; Alloy & Bolts 2,416
- Hierarchy: Minutes 10.2; Deaths 0; Health bars lost 5.0; XP 19,867; Items 43.7; Scrip 72,232; Alloy & Bolts 2,375
- Recursion: Minutes 10.5; Deaths 0; Health bars lost 4.9; XP 19,549; Items 35.0; Scrip 73,587; Alloy & Bolts 2,424
- Corruption: Minutes 10.2; Deaths 0; Health bars lost 4.9; XP 19,901; Items 42.7; Scrip 72,264; Alloy & Bolts 2,499

Item counts of single runs scatter widely (31 to 66). Four more seeds of Bloom Gallery that both sides cleared gave 44.8 items without a contract and 40.8 with Overpopulation, so its 50.0 above is no lasting bonus. The kill-by-kill comparison over nine runs per contract in `rewards.test.ts` holds item counts within 12 %.

## Still open

- `npm run verify` and the attached screenshot (task 4.1).
- No person has played the contracts. The bot never needed a stim, so the runs say little about how hard a contract feels.
- The power-cut sounds were not judged by ear.
- On two of nine Bloom Gallery seeds (5 and 7) the bot got lost, with and without a contract alike. Every enemy and the exit were reachable on foot, and no side room stood near.
