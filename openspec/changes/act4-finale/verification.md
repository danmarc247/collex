# Verification for act4-finale

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Run without a browser | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Idle does nothing | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — update before start does nothing |
| Pullback end | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Run end | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Hold begins | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — snap, then black hold, then prompt at the exact boundaries |
| Prompt at 59.55 s | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Halfway gain | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Sweep value | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Hard mute | `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — audio hard-mutes once, late in the snap, and dispose does not mute twice |
| Overlay in hold | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Prompt click in test mode | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| Input captured | Planned check in `tests/unit/game/collapseTimeline.test.ts` | Collex-7si | Pending |
| No finale elsewhere | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Due | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Not due | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Ring positions | `tests/unit/sim/wetRoomFinale.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Ring positions |
| HUD relabel | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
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
| The arbitrator does not fight | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Boss defeated | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| A swing already under way | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Burned down to nothing | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — burning to 0 health opens the core too |
| Nobody attacks while the core asks | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — the core stays open at 0 health, and nobody attacks while it asks |
| Standing still is an answer | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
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
| A second Silence | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Gates | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Timeline of a refusal | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Renewal | `tests/unit/game/endingWatch.test.ts` and `tests/unit/story/compile.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 781e7313 — renewal never starts it · chapter 17 is reached from the finale and marks itself seen |
| Debug start | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Return after a refusal | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Standing still in free roam | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Endings stay as they were | `tests/unit/sim/finale.test.ts` | Collex-7si | Vitest passed 2026-12-22 |
| Repeat fight | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Refusal keeps the character | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Reload mid-collapse | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Second ending | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Test mode | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Refusal is not a boss kill | `tests/unit/sim/finaleRuntime.test.ts` | Collex-7si | Vitest passed 2026-12-22 at 80c6db36 — Refusal is not a boss kill |
| Renewal keeps the save | Planned check in `tests/unit/sim/finale.test.ts` | Collex-7si | Pending |
| Unlock table | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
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
| No finale on a Stacks floor | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| The campaign tells every chapter without a Stacks floor | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| The station panel starts a talk chapter | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| Weapon raised | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| Sovereign down | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| Lines may repeat | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| Long scenes are heard in full | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
| Silence during the fight | Planned check in `tests/unit/story/director.test.ts` | Collex-7si | Pending |
